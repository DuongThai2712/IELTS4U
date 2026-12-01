<?php

namespace App\Http\Controllers\Api;

use App\Services\Social\NotificationService;
use App\Http\Controllers\Controller;
use App\Models\Comment;
use App\Models\Content;
use App\Models\Post;
use App\Models\Report;
use App\Models\User;
use App\Services\Content\ContentService;
use App\Services\RateLimitService;
use App\Services\SecurityEventsService;
use App\Support\ApiError;
use App\Support\Crypto;
use App\Support\Input;
use App\Support\Time;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;

/** Báo cáo vi phạm (docs/02 mục 6.7): người học gửi (MD11), Moderator xử lý theo từng đối tượng (366:6785). */
class ReportsController extends Controller
{
    public const TARGETS = ['CONTENT', 'POST', 'COMMENT', 'USER', 'MESSAGE'];

    /** MD11 (bài đăng, bình luận…): SPAM · HARASSMENT · INAPPROPRIATE · MISINFORMATION · OTHER; nội dung học tập (366:6785): WRONG_ANSWER · COPYRIGHT · HARD_TO_UNDERSTAND. */
    public const REASONS = ['SPAM', 'HARASSMENT', 'INAPPROPRIATE', 'MISINFORMATION', 'WRONG_ANSWER', 'COPYRIGHT', 'HARD_TO_UNDERSTAND', 'OTHER'];

    public function __construct(private ContentService $content, private SecurityEventsService $events, private RateLimitService $rl) {}

    /** [owner_id, title] của đối tượng bị báo cáo; null nếu không tồn tại / không hiển thị. */
    private function target(string $type, string $id): ?array
    {
        return match ($type) {
            'CONTENT' => ($c = Content::query()->where('id', $id)->where('status', 'APPROVED')->first()) ? [$c->author_id, $c->title] : null,
            'POST' => ($p = Post::query()->where('id', $id)->where('status', 'PUBLISHED')->first()) ? [$p->author_id, $p->title] : null,
            'COMMENT' => ($c = Comment::query()->where('id', $id)->whereNull('deleted_at')->first()) ? [$c->author_id, 'Bình luận: '.mb_substr($c->body, 0, 120)] : null,
            'USER' => ($u = User::find($id)) ? [$u->id, $u->display_name ?? $u->full_name] : null,
            'MESSAGE' => $this->messageTarget($id),
            default => null,
        };
    }

    /** Tin nhắn: chỉ thành viên hội thoại báo cáo được tin của người kia (chưa thu hồi). Tiêu đề = trích đoạn để Moderator xem xét. */
    private function messageTarget(string $id): ?array
    {
        $uid = request()->attributes->get('auth')['id'] ?? null;
        $m = DB::table('messages')->where('id', $id)->whereNull('deleted_at')->first();
        $c = $m ? DB::table('conversations')->where('id', $m->conversation_id)->first() : null;
        if (! $c || ($c->user_a !== $uid && $c->user_b !== $uid)) {
            return null;
        }
        try {
            $text = $m->body_enc ? Crypt::decryptString($m->body_enc) : '[Tệp đính kèm]';
        } catch (\Throwable) {
            $text = '';
        }

        return [$m->sender_id, 'Tin nhắn: '.mb_substr($text, 0, 120)];
    }

    public function store(Request $r): JsonResponse
    {
        $d = Input::validate($r->all(), ['target_type' => 'required|in:'.implode(',', self::TARGETS), 'target_id' => 'required|string|max:64',
            'reason_code' => 'required|in:'.implode(',', self::REASONS), 'detail' => 'nullable|string|max:1000'], ['reason_code.required' => 'Vui lòng chọn lý do']);
        $uid = $this->user($r)['id'];
        $this->rl->consume("report:$uid", 20, 3600);
        [$owner, $title] = $this->target($d['target_type'], $d['target_id']) ?? throw ApiError::notFound();
        if ($owner === $uid) {
            throw ApiError::validation(['target_id' => 'Không thể báo cáo nội dung của chính bạn']);
        }
        try {
            Report::create(['id' => Crypto::newId(), 'reporter_id' => $uid, 'target_type' => $d['target_type'], 'target_id' => $d['target_id'], 'target_owner_id' => $owner,
                'target_title' => mb_substr($title, 0, 200), 'reason_code' => $d['reason_code'], 'detail' => isset($d['detail']) ? trim($d['detail']) : null, 'created_at' => Time::now()]);
        } catch (UniqueConstraintViolationException) {
            throw new ApiError(409, 'ALREADY_REPORTED', 'Bạn đã báo cáo nội dung này rồi');
        }

        return response()->json(['reported' => true], 201);
    }

    /** Gom theo đối tượng bị báo cáo. */
    public function index(Request $r): JsonResponse
    {
        $d = Input::validate($r->query(), ['status' => 'nullable|in:OPEN,RESOLVED,DISMISSED', 'q' => 'nullable|string|max:100',
            'target_type' => 'nullable|in:'.implode(',', self::TARGETS), 'reason_code' => 'nullable|in:'.implode(',', self::REASONS), 'sort' => 'nullable|in:newest,oldest,most']);
        $status = $d['status'] ?? 'OPEN';
        $page = Input::int($r->query('page'), 1, 1, 100000);
        $size = Input::int($r->query('page_size'), 10, 1, 50);
        $q = Report::query()->where('status', $status)
            ->when($d['target_type'] ?? null, fn ($b, $t) => $b->where('target_type', $t))
            ->when($d['reason_code'] ?? null, fn ($b, $x) => $b->where('reason_code', $x))
            ->when(trim($d['q'] ?? ''), fn ($b, $s) => $b->where('target_title', 'like', '%'.addcslashes($s, '%_\\').'%'))
            ->select('target_type', 'target_id', DB::raw('count(*) n'), DB::raw('min(created_at) first_at'), DB::raw('max(created_at) last_at'), DB::raw('max(target_title) title'), DB::raw('max(target_owner_id) owner'))
            ->groupBy('target_type', 'target_id');
        $q = match ($d['sort'] ?? 'newest') { 'oldest' => $q->orderBy('first_at'), 'most' => $q->orderByDesc('n'), default => $q->orderByDesc('last_at') };
        $all = $q->get();
        $rows = $all->slice(($page - 1) * $size, $size)->values();
        $users = ContentService::users($rows->pluck('owner'));
        $reasons = Report::query()->where('status', $status)->whereIn('target_id', $rows->pluck('target_id'))->select('target_type', 'target_id', 'reason_code', DB::raw('count(*) n'))
            ->groupBy('target_type', 'target_id', 'reason_code')->get()->groupBy(fn ($x) => "$x->target_type:$x->target_id");
        $counts = Report::query()->select('status', DB::raw('count(distinct target_type, target_id) n'))->groupBy('status')->pluck('n', 'status');

        return response()->json([
            'data' => $rows->map(fn ($x) => [
                'target_type' => $x->target_type, 'target_id' => $x->target_id, 'title' => $x->title, 'report_count' => (int) $x->n,
                'main_reason' => ($reasons["$x->target_type:$x->target_id"] ?? collect())->sortByDesc('n')->first()?->reason_code,
                'first_at' => Time::iso($x->first_at), 'last_at' => Time::iso($x->last_at),
                'owner' => isset($users[$x->owner]) ? ['id' => $x->owner, 'name' => $users[$x->owner]->display_name ?? $users[$x->owner]->full_name] : null,
            ]),
            'meta' => ['page' => $page, 'page_size' => $size, 'total' => $all->count(), 'total_pages' => (int) ceil($all->count() / $size),
                'counts' => ['OPEN' => (int) ($counts['OPEN'] ?? 0), 'RESOLVED' => (int) ($counts['RESOLVED'] ?? 0), 'DISMISSED' => (int) ($counts['DISMISSED'] ?? 0)]],
        ]);
    }

    /** "Chi tiết báo cáo". */
    public function show(string $type, string $id): JsonResponse
    {
        $list = Report::query()->where(['target_type' => $type, 'target_id' => $id])->orderByDesc('created_at')->get();
        $list->isNotEmpty() ?: throw ApiError::notFound();
        $open = $list->where('status', 'OPEN');
        $use = $open->isNotEmpty() ? $open : $list;
        $owner = $list->first()->target_owner_id;
        $u = $owner ? User::find($owner) : null;
        $link = match ($type) {
            'CONTENT' => '/quan-tri/noi-dung/xem/'.$id.'/', 'POST' => '/dien-dan/'.$id.'/',
            'COMMENT' => ($c = Comment::find($id)) ? '/dien-dan/'.$c->post_id.'/' : null, 'USER' => '/quan-tri/nguoi-dung/'.$id.'/', default => null,
        };

        return response()->json([
            'target_type' => $type, 'target_id' => $id, 'title' => $list->first()->target_title, 'link' => $link,
            'owner' => $u ? ['id' => $u->id, 'name' => $u->display_name ?? $u->full_name] : null,
            'status' => $open->isNotEmpty() ? 'OPEN' : $list->first()->status,
            'report_count' => $use->count(), 'last_at' => Time::iso($use->first()->created_at),
            'by_reason' => $use->groupBy('reason_code')->map(fn ($g, $k) => ['reason_code' => $k, 'count' => $g->count()])->sortByDesc('count')->values(),
            'details' => $use->filter(fn ($x) => $x->detail)->take(5)->map(fn ($x) => ['reason_code' => $x->reason_code, 'detail' => $x->detail, 'at' => Time::iso($x->created_at)])->values(),
        ]);
    }

    /** "Bỏ qua báo cáo" / "Cảnh báo người đăng" / "Gỡ nội dung". */
    public function resolve(Request $r, string $type, string $id): JsonResponse
    {
        $d = Input::validate($r->all(), ['action' => 'required|in:DISMISS,WARN_AUTHOR,REMOVE_CONTENT', 'note' => 'nullable|string|max:500']);
        $actor = $this->user($r);
        $open = Report::query()->where(['target_type' => $type, 'target_id' => $id, 'status' => 'OPEN']);
        (clone $open)->exists() ?: throw new ApiError(409, 'INVALID_STATE', 'Không còn báo cáo chưa xử lý cho đối tượng này');
        $owner = (clone $open)->value('target_owner_id');
        DB::transaction(function () use ($d, $type, $id, $actor) {
            if ($d['action'] === 'REMOVE_CONTENT') {
                match ($type) {
                    'CONTENT' => $this->content->remove(Content::findOrFail($id), $actor, $d['note'] ?? 'Gỡ do báo cáo vi phạm'),
                    'POST' => Post::query()->where('id', $id)->update(['status' => 'REMOVED', 'pinned' => false]),
                    'COMMENT' => Comment::query()->where('id', $id)->update(['deleted_at' => Time::db()]),
                    'MESSAGE' => DB::table('messages')->where('id', $id)->update(['deleted_at' => Time::db(), 'body_enc' => null, 'attachment_upload_id' => null]),
                    default => throw ApiError::validation(['action' => 'Không gỡ được đối tượng này; hãy dùng Khóa tài khoản ở Quản lý người dùng']),
                };
            }
        });
        $open->update(['status' => $d['action'] === 'DISMISS' ? 'DISMISSED' : 'RESOLVED', 'resolved_action' => $d['action'], 'resolved_by' => $actor['id'], 'resolution_note' => $d['note'] ?? null, 'resolved_at' => Time::db()]);
        $this->events->audit('REPORT_'.$d['action'], $actor['id'], strtolower($type), $id, ['owner' => $owner, 'note' => $d['note'] ?? null], $this->ip($r));
        // "Cảnh báo người đăng" → thông báo CONTENT_WARNING cho người đăng (docs/15 ý 12).
        if ($d['action'] === 'WARN_AUTHOR' && $owner) {
            $title = Report::query()->where(['target_type' => $type, 'target_id' => $id])->value('target_title');
            NotificationService::notify($owner, 'CONTENT_WARNING', 'Nội dung "'.NotificationService::quote((string) $title, 60).'" của bạn bị cảnh báo vì vi phạm quy định cộng đồng'.(! empty($d['note']) ? ': '.$d['note'] : ''), null, $actor['id']);
        }

        return response()->json(['status' => $d['action'] === 'DISMISS' ? 'DISMISSED' : 'RESOLVED']);
    }
}
