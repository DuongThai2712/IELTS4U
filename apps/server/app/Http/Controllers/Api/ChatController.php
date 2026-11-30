<?php

namespace App\Http\Controllers\Api;

use Anthropic\Messages\RawContentBlockDeltaEvent;
use Anthropic\Messages\RawMessageDeltaEvent;
use Anthropic\Messages\RawMessageStartEvent;
use Anthropic\Messages\TextDelta;
use App\Http\Controllers\Controller;
use App\Models\Attempt;
use App\Models\ChatMessage;
use App\Models\ChatSession;
use App\Models\LearningGoal;
use App\Models\SkillResult;
use App\Models\Upload;
use App\Services\Ai\ClaudeService;
use App\Services\Ai\PermanentAiError;
use App\Services\Ai\Prompts;
use App\Services\RateLimitService;
use App\Services\StorageService;
use App\Services\UploadsService;
use App\Support\ApiError;
use App\Support\Crypto;
use App\Support\Input;
use App\Support\Time;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;
use ZipArchive;

/** A-IELTS chatbot (docs/02 mục 10.1). System prompt cố định ở server; trả lời stream SSE: delta / done / error. */
class ChatController extends Controller
{
    private const HISTORY = 20;

    public function __construct(
        private ClaudeService $claude,
        private UploadsService $uploads,
        private StorageService $storage,
        private RateLimitService $rl,
    ) {}

    private function owned(Request $r, string $id): ChatSession
    {
        $s = ChatSession::find($id);
        if (! $s || $s->user_id !== $this->user($r)['id']) {
            throw ApiError::notFound();
        }

        return $s;
    }

    public function create(Request $r): JsonResponse
    {
        $now = Time::now();
        $s = ChatSession::create(['id' => Crypto::newId(), 'user_id' => $this->user($r)['id'], 'created_at' => $now, 'updated_at' => $now]);

        return response()->json(['id' => $s->id, 'created_at' => Time::iso($s->created_at)], 201);
    }

    public function index(Request $r): JsonResponse
    {
        $rows = ChatSession::query()->where('user_id', $this->user($r)['id'])->orderByDesc('updated_at')->limit(20)->get();

        return response()->json(['data' => $rows->map(fn ($s) => ['id' => $s->id, 'title' => $s->title, 'updated_at' => Time::iso($s->updated_at)])]);
    }

    public function messages(Request $r, string $id): JsonResponse
    {
        $this->owned($r, $id);
        $rows = ChatMessage::query()->where('session_id', $id)->orderBy('created_at')->limit(200)->get();
        $ups = Upload::query()->whereIn('id', $rows->pluck('attachments')->flatten())->get(['id', 'original_name', 'mime'])->keyBy('id');

        return response()->json(['data' => $rows->map(fn ($m) => [
            'id' => $m->id, 'role' => $m->role, 'content' => $m->content,
            'attachments' => collect($m->attachments)->map(fn ($a) => $ups->get($a))->filter()->map(fn ($u) => ['id' => $u->id, 'name' => $u->original_name, 'mime' => $u->mime])->values(),
            'created_at' => Time::iso($m->created_at),
        ])]);
    }

    public function destroy(Request $r, string $id): Response
    {
        $this->owned($r, $id)->delete();

        return response()->noContent();
    }

    /** Tóm tắt hồ sơ học tập của CHÍNH người dùng (không đưa dữ liệu người khác vào ngữ cảnh). */
    private function profile(string $userId): string
    {
        $g = LearningGoal::find($userId);
        $goal = $g ? "Target band $g->target_band, exam date ".(Time::date($g->exam_date) ?? 'unknown').', priority skills '.(implode(', ', $g->priority_skills ?? []) ?: 'none').'.' : 'No learning goal set.';
        $ids = Attempt::query()->where(['user_id' => $userId, 'status' => 'GRADED'])->orderByDesc('submitted_at')->limit(5)->pluck('id');
        $res = SkillResult::query()->whereIn('attempt_id', $ids)->get()->groupBy('attempt_id');
        $recent = $ids->isEmpty() ? 'No graded tests yet.' : $ids->map(fn ($a) => $res->get($a, collect())->map(fn ($x) => "$x->skill $x->band")->implode(', '))->implode(' | ');

        return "Learner study summary: $goal Recent results: $recent";
    }

    /** Đọc chữ trong DOCX (word/document.xml), giữ ngắt đoạn. */
    private static function docxText(string $buf): string
    {
        $tmp = tempnam(sys_get_temp_dir(), 'dx');
        file_put_contents($tmp, $buf);
        $zip = new ZipArchive;
        $xml = $zip->open($tmp) === true ? (string) $zip->getFromName('word/document.xml') : '';
        if ($xml !== '') {
            $zip->close();
        }
        @unlink($tmp);
        $xml = preg_replace(['/<w:tab[^>]*\/>/', '/<w:br[^>]*\/>/', '/<\/w:p>/'], ["\t", "\n", "\n"], $xml);

        return trim(html_entity_decode(strip_tags($xml), ENT_QUOTES | ENT_XML1));
    }

    private function attachmentBlocks(string $userId, array $ids): array
    {
        $out = [];
        foreach ($ids as $id) {
            $up = $this->uploads->own($userId, $id, 'CHAT_ATTACHMENT');
            $buf = $this->storage->get($up->storage_key);
            if (str_starts_with($up->mime, 'image/')) {
                $out[] = ['type' => 'image', 'source' => ['type' => 'base64', 'mediaType' => $up->mime, 'data' => base64_encode($buf)]];
            } elseif ($up->mime === 'application/pdf') {
                $out[] = ['type' => 'document', 'source' => ['type' => 'base64', 'mediaType' => 'application/pdf', 'data' => base64_encode($buf)], 'title' => $up->original_name ?? 'document.pdf'];
            } else {
                $out[] = ['type' => 'document', 'source' => ['type' => 'text', 'mediaType' => 'text/plain', 'data' => mb_substr(self::docxText($buf), 0, 200000)], 'title' => $up->original_name ?? 'document.docx'];
            }
        }

        return $out;
    }

    public function send(Request $r, string $id): StreamedResponse
    {
        $d = Input::validate($r->all(), ['content' => 'required|string|max:2000', 'attachments' => 'nullable|array|max:3', 'attachments.*' => 'string|max:64']);
        $content = trim($d['content']);
        if ($content === '') {
            throw ApiError::validation(['content' => 'Vui lòng nhập câu hỏi']);
        }
        $s = $this->owned($r, $id);
        $uid = $this->user($r)['id'];
        $this->rl->consume("chat:$uid", 30, 3600, 'Bạn đã gửi quá 30 tin trong 1 giờ. Vui lòng thử lại sau.');
        $atts = $d['attachments'] ?? [];
        $files = $this->attachmentBlocks($uid, $atts);
        $history = ChatMessage::query()->where('session_id', $id)->orderByDesc('created_at')->limit(self::HISTORY)->get()->reverse()->values();
        ChatMessage::create(['id' => Crypto::newId(), 'session_id' => $id, 'role' => 'user', 'content' => $content, 'attachments' => $atts, 'created_at' => Time::now()]);
        $s->update(['title' => $s->title ?? mb_substr($content, 0, 80), 'updated_at' => Time::now()]);
        $profile = $this->profile($uid);

        return response()->stream(function () use ($id, $history, $files, $content, $profile) {
            $send = function (string $event, array $data) {
                echo "event: $event\ndata: ".json_encode($data, JSON_UNESCAPED_UNICODE)."\n\n";
                if (ob_get_level() > 0) {
                    ob_flush();
                }
                flush();
            };
            $text = '';
            $save = fn (string $t, ?array $usage = null) => ChatMessage::create(['id' => Crypto::newId(), 'session_id' => $id, 'role' => 'assistant', 'content' => $t, 'attachments' => [], 'usage' => $usage, 'created_at' => Time::now()]);
            try {
                if ($this->claude->fake()) {
                    $text = 'Giả lập trả lời: '.mb_substr($content, 0, 50).' ('.count($files).' tệp)';
                    $send('delta', ['text' => $text]);
                    $send('done', ['message_id' => $save($text)->id, 'text' => $text]);

                    return;
                }
                $messages = $history->map(fn ($m) => ['role' => $m->role, 'content' => $m->attachments ? "$m->content\n[đã đính kèm ".count($m->attachments).' tệp]' : $m->content])->all();
                $messages[] = ['role' => 'user', 'content' => [...$files, ['type' => 'text', 'text' => $content]]];
                $stream = $this->claude->client()->messages->createStream(
                    model: $this->claude->model(),
                    maxTokens: 4000,
                    outputConfig: ['effort' => 'low'],
                    system: [['type' => 'text', 'text' => Prompts::CHAT, 'cacheControl' => ['type' => 'ephemeral']], ['type' => 'text', 'text' => $profile]],
                    messages: $messages,
                );
                $usage = ['input_tokens' => 0, 'output_tokens' => 0];
                $stop = null;
                foreach ($stream as $ev) {
                    if (connection_aborted()) {
                        break;
                    }
                    if ($ev instanceof RawMessageStartEvent) {
                        $usage['input_tokens'] = $ev->message->usage->inputTokens;
                    } elseif ($ev instanceof RawContentBlockDeltaEvent && $ev->delta instanceof TextDelta) {
                        $text .= $ev->delta->text;
                        $send('delta', ['text' => $ev->delta->text]);
                    } elseif ($ev instanceof RawMessageDeltaEvent) {
                        $usage['output_tokens'] = $ev->usage->outputTokens;
                        $stop = $ev->delta->stopReason ?? $stop;
                    }
                }
                if ($stop === 'refusal' && $text === '') {
                    $text = 'Xin lỗi, mình không thể hỗ trợ yêu cầu này.';
                    $send('delta', ['text' => $text]);
                }
                $send('done', ['message_id' => $save($text, $usage)->id, 'text' => $text]);
            } catch (Throwable $e) {
                Log::warning('Chat lỗi: '.$e->getMessage());
                if ($text !== '') {
                    $save($text);
                }
                $send('error', ['message' => $e instanceof PermanentAiError ? 'Trợ lý AI chưa được cấu hình. Vui lòng thử lại sau.' : 'Trợ lý AI đang bận. Vui lòng thử lại sau.']);
            }
        }, 200, ['Content-Type' => 'text/event-stream; charset=utf-8', 'Cache-Control' => 'no-cache, no-transform', 'X-Accel-Buffering' => 'no']);
    }
}
