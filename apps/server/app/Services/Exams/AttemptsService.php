<?php

namespace App\Services\Exams;

use App\Services\Social\NotificationService;
use App\Services\Social\SocialService;
use App\Jobs\RunAiJob;
use App\Models\AiJob;
use App\Models\Attempt;
use App\Models\AttemptAnswer;
use App\Models\Exam;
use App\Models\ExamPart;
use App\Models\ExamSection;
use App\Models\Question;
use App\Models\QuestionGroup;
use App\Models\SkillResult;
use App\Models\SpeakingRecording;
use App\Models\Upload;
use App\Models\WritingAnswer;
use App\Services\StorageService;
use App\Support\ApiError;
use App\Support\Crypto;
use App\Support\Time;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

/** Lượt làm bài (docs/02 mục 4.3–4.5): bắt đầu, nạp đề, tự lưu, chuyển kỹ năng, nộp, chấm, tự nộp khi hết giờ. */
class AttemptsService
{
    public const SKILL_ORDER = ['LISTENING', 'READING', 'WRITING', 'SPEAKING'];

    private const GRACE_SECONDS = 5;

    public function __construct(private StorageService $storage) {}

    public function owned(string $userId, string $id): Attempt
    {
        $a = Attempt::find($id);
        if (! $a || $a->user_id !== $userId) {
            throw ApiError::notFound();
        }

        return $a;
    }

    private function open(Attempt $a): void
    {
        if ($a->status !== 'IN_PROGRESS') {
            throw new ApiError(409, 'ATTEMPT_CLOSED', 'Bài làm đã đóng');
        }
        if ($a->deadline_at && $a->deadline_at->getTimestamp() + self::GRACE_SECONDS < time()) {
            throw new ApiError(409, 'ATTEMPT_CLOSED', 'Đã hết giờ làm bài');
        }
    }

    public static function enqueueAi(string $aiJobId): void
    {
        RunAiJob::dispatch($aiJobId);
    }

    /** POST /attempts. */
    public function start(string $userId, array $d): array
    {
        $exam = Exam::query()->where('id', $d['exam_id'])->where('status', 'PUBLISHED')->where('published_at', '<=', Time::db())->first() ?? throw ApiError::notFound();
        $sections = ExamSection::query()->where('exam_id', $exam->id)->get()->keyBy('skill');
        $full = $d['mode'] === 'FULL_TEST';
        $skill = $full ? null : ($d['skill'] ?? null);
        if (! $full && ! $skill) {
            throw ApiError::validation(['skill' => 'Vui lòng chọn kỹ năng']);
        }
        if ($full && count(array_diff(self::SKILL_ORDER, $sections->keys()->all()))) {
            throw new ApiError(409, 'EXAM_INCOMPLETE', 'Đề chưa đủ 4 kỹ năng để làm Full Test');
        }
        $existing = Attempt::query()->where(['user_id' => $userId, 'exam_id' => $exam->id, 'mode' => $d['mode'], 'status' => 'IN_PROGRESS'])
            ->when($skill, fn ($q) => $q->where('skill', $skill), fn ($q) => $q->whereNull('skill'))->value('id');
        if ($existing) {
            throw new ApiError(409, 'ATTEMPT_IN_PROGRESS', 'Bạn đang có một lượt làm dở', ['attempt_id' => $existing]);
        }

        $partIds = fn ($sec) => ExamPart::query()->where('section_id', $sec->id)->orderBy('order')->pluck('id')->all();
        if ($skill) {
            $sec = $sections->get($skill) ?? throw ApiError::validation(['skill' => 'Đề không có kỹ năng này']);
            $all = $partIds($sec);
            if ($d['mode'] === 'PRACTICE' && ! empty($d['part_ids'])) {
                if (array_diff($d['part_ids'], $all)) {
                    throw ApiError::validation(['part_ids' => 'Phần thi không hợp lệ']);
                }
                $parts = array_values(array_intersect($all, $d['part_ids']));
            } else {
                $parts = $all;
            }
            // SIMULATION: thời lượng chuẩn do server áp; PRACTICE: null = "No limit".
            $limit = $d['mode'] === 'SIMULATION' ? $sec->duration_minutes : ($d['time_limit_minutes'] ?? null);
        } else {
            $parts = [];
            foreach (self::SKILL_ORDER as $s) {
                $parts = array_merge($parts, $partIds($sections[$s]));
            }
            $limit = $sections['LISTENING']->duration_minutes;
        }

        $now = Time::now();
        $a = DB::transaction(function () use ($userId, $exam, $d, $skill, $parts, $limit, $now) {
            $a = Attempt::create([
                'id' => Crypto::newId(), 'user_id' => $userId, 'exam_id' => $exam->id, 'mode' => $d['mode'], 'skill' => $skill, 'part_ids' => $parts,
                'time_limit_minutes' => $limit, 'status' => 'IN_PROGRESS', 'current_skill' => $skill ?? 'LISTENING', 'finished_skills' => [],
                'started_at' => $now, 'deadline_at' => $limit ? $now->addMinutes($limit) : null, 'client_seq' => 0,
            ]);
            Exam::query()->where('id', $exam->id)->increment('attempt_count');

            return $a;
        });

        return $this->view($a);
    }

    /** Part kèm nhóm câu hỏi và câu hỏi. @return Collection<int, ExamPart> */
    public static function partsFull(array $ids, ?string $skill = null): Collection
    {
        $parts = ExamPart::query()->whereIn('exam_parts.id', $ids)
            ->when($skill, fn ($q) => $q->join('exam_sections', 'exam_sections.id', '=', 'exam_parts.section_id')->where('exam_sections.skill', $skill))
            ->orderBy('order')->get(['exam_parts.*']);
        $groups = QuestionGroup::query()->whereIn('part_id', $parts->pluck('id'))->orderBy('order')->get();
        $questions = Question::query()->whereIn('group_id', $groups->pluck('id'))->orderBy('number')->get()->groupBy('group_id');
        foreach ($groups as $g) {
            $g->setRelation('questions', $questions->get($g->id, collect()));
        }
        $byPart = $groups->groupBy('part_id');
        foreach ($parts as $p) {
            $p->setRelation('groups', $byPart->get($p->id, collect()));
        }

        return $parts;
    }

    /** Đề KHÔNG kèm đáp án — dùng cho học viên khi đang làm bài. */
    public static function partPublic(ExamPart $p, array $urls): array
    {
        $st = $p->stimulus ?? [];
        $imageKey = is_string($st['imageKey'] ?? null) ? $st['imageKey'] : null;
        unset($st['imageKey']);
        if ($imageKey) {
            $st['image_url'] = $urls[$imageKey] ?? null;
        }

        return [
            'id' => $p->id, 'order' => $p->order, 'title' => $p->title, 'stimulus' => (object) $st, 'timing' => $p->timing,
            'groups' => $p->groups->map(fn ($g) => [
                'id' => $g->id, 'order' => $g->order, 'instructions' => $g->instructions, 'type' => $g->type, 'options' => $g->options,
                'questions' => $g->questions->map(fn ($q) => ['id' => $q->id, 'number' => $q->number, 'prompt' => $q->prompt, 'options' => $q->options, 'word_limit' => $q->word_limit])->values(),
            ])->values(),
        ];
    }

    /** Nạp bài đang làm: đề (không đáp án) của kỹ năng hiện tại, câu trả lời đã lưu, thời gian còn lại. */
    public function view(Attempt $a): array
    {
        $skill = $a->current_skill ?? $a->skill;
        $section = ExamSection::query()->where(['exam_id' => $a->exam_id, 'skill' => $skill])->first() ?? throw ApiError::notFound();
        $parts = self::partsFull($a->part_ids, $skill);
        $urls = [];
        foreach ($parts as $p) {
            if (is_string($k = $p->stimulus['imageKey'] ?? null)) {
                $urls[$k] = $this->storage->signedUrl($k, StorageService::imageMime($k), 3 * 3600)['url'];
            }
        }
        // MIME phải khớp định dạng thật: routes/files/raw trả Content-Type kèm X-Content-Type-Options: nosniff,
        // nên file .wav mà khai audio/mpeg sẽ bị trình duyệt từ chối phát.
        $audioMime = $section->audio_key && str_ends_with(strtolower($section->audio_key), '.wav') ? 'audio/wav'
            : ($section->audio_key && str_ends_with(strtolower($section->audio_key), '.m4a') ? 'audio/mp4' : 'audio/mpeg');
        $audio = $skill === 'LISTENING' && $section->audio_key ? $this->storage->signedUrl($section->audio_key, $audioMime, 3 * 3600) : null;

        return [
            'attempt_id' => $a->id,
            'exam_id' => $a->exam_id,
            'exam_title' => Exam::query()->where('id', $a->exam_id)->value('title') ?? '',
            'mode' => $a->mode,
            'skill' => $a->skill,
            'current_skill' => $skill,
            'finished_skills' => $a->finished_skills,
            'status' => $a->status,
            'started_at' => Time::iso($a->started_at),
            'deadline_at' => Time::iso($a->deadline_at),
            'server_time' => Time::iso(Time::now()),
            'client_seq' => $a->client_seq,
            'section' => [
                'skill' => $skill,
                'duration_minutes' => $section->duration_minutes,
                // SIMULATION / FULL_TEST: Listening phát audio 1 lần, không tua (như Inspera).
                'audio' => $audio ? ['file_url' => $audio['url'], 'single_play' => $a->mode !== 'PRACTICE'] : null,
                'parts' => $parts->map(fn ($p) => self::partPublic($p, $urls))->values(),
            ],
            'answers' => AttemptAnswer::query()->where('attempt_id', $a->id)->get()->map(fn ($x) => ['question_id' => $x->question_id, 'value' => $x->value]),
            'writing' => WritingAnswer::query()->where('attempt_id', $a->id)->get()->map(fn ($w) => ['task_id' => $w->part_id, 'text' => $w->text, 'ocr_status' => $w->ocr_status]),
            'recordings' => SpeakingRecording::query()->where('attempt_id', $a->id)->get()->map(fn ($r) => ['question_id' => $r->question_id, 'upload_id' => $r->upload_id, 'duration_ms' => $r->duration_ms]),
        ];
    }

    /** question_id → [type, part_id, skill] của các câu thuộc lượt làm. */
    private function questionMap(Attempt $a): array
    {
        $rows = Question::query()->join('question_groups as g', 'g.id', '=', 'questions.group_id')->join('exam_parts as p', 'p.id', '=', 'g.part_id')
            ->join('exam_sections as s', 's.id', '=', 'p.section_id')->whereIn('p.id', $a->part_ids)
            ->get(['questions.id', 'g.type', 'p.id as part_id', 's.skill']);

        return $rows->keyBy('id')->all();
    }

    /** PATCH /attempts/{id}/answers — tự lưu; client_seq cũ hơn bị bỏ qua. */
    public function save(Attempt $a, array $d): array
    {
        $this->open($a);
        $skill = $a->current_skill ?? $a->skill;
        $upd = Attempt::query()->where('id', $a->id)->where('client_seq', '<', $d['client_seq'])->where('status', 'IN_PROGRESS')->update(['client_seq' => $d['client_seq']]);
        if (! $upd) {
            return ['saved' => false, 'client_seq' => $a->client_seq];
        }
        $qmap = $this->questionMap($a);
        $writingParts = ! empty($d['writing']) ? ExamPart::query()->join('exam_sections as s', 's.id', '=', 'exam_parts.section_id')->whereIn('exam_parts.id', $a->part_ids)->where('s.skill', 'WRITING')->pluck('exam_parts.id')->all() : [];
        if (! empty($d['writing']) && $skill !== 'WRITING') {
            throw ApiError::validation(['writing' => 'Không phải phần Writing']);
        }
        DB::transaction(function () use ($a, $d, $qmap, $skill, $writingParts) {
            $now = Time::db();
            foreach ($d['answers'] ?? [] as $x) {
                $q = $qmap[$x['question_id']] ?? null;
                if (! $q || $q->skill !== $skill || in_array($q->type, ['WRITING_TASK', 'SPEAKING_QUESTION'], true)) {
                    continue;
                }
                $v = $x['value'] ?? null;
                $where = ['attempt_id' => $a->id, 'question_id' => $x['question_id']];
                if ($v === null || (is_string($v) && trim($v) === '') || (is_array($v) && ! $v)) {
                    AttemptAnswer::query()->where($where)->delete();
                } else {
                    AttemptAnswer::query()->upsert([$where + ['value' => json_encode($v, JSON_UNESCAPED_UNICODE), 'updated_at' => $now]], ['attempt_id', 'question_id'], ['value', 'updated_at']);
                }
            }
            foreach ($d['writing'] ?? [] as $w) {
                if (! in_array($w['task_id'], $writingParts, true)) {
                    continue;
                }
                WritingAnswer::query()->upsert([['attempt_id' => $a->id, 'part_id' => $w['task_id'], 'text' => $w['text'], 'handwriting_upload_ids' => '[]', 'updated_at' => $now]], ['attempt_id', 'part_id'], ['text', 'updated_at']);
            }
        });

        return ['saved' => true, 'client_seq' => $d['client_seq']];
    }

    /** FULL_TEST: khóa kỹ năng hiện tại, chuyển sang kỹ năng tiếp theo; hết kỹ năng thì nộp. */
    public function finishSection(Attempt $a, string $skill, string $by = 'USER'): array
    {
        if ($a->mode !== 'FULL_TEST') {
            throw ApiError::validation(['skill' => 'Chỉ dùng cho Full Test']);
        }
        if ($a->status !== 'IN_PROGRESS' || $a->current_skill !== $skill) {
            throw new ApiError(409, 'ATTEMPT_CLOSED', 'Kỹ năng này đã kết thúc');
        }
        $next = self::SKILL_ORDER[array_search($skill, self::SKILL_ORDER, true) + 1] ?? null;
        if (! $next) {
            return $this->submit($a, $by);
        }
        $sec = ExamSection::query()->where(['exam_id' => $a->exam_id, 'skill' => $next])->firstOrFail();
        $a->update(['finished_skills' => [...$a->finished_skills, $skill], 'current_skill' => $next, 'time_limit_minutes' => $sec->duration_minutes, 'deadline_at' => Time::now()->addMinutes($sec->duration_minutes)]);

        return $this->view($a);
    }

    /** Nộp bài: chấm L/R ngay; Writing/Speaking tạo job AI. Gọi lại khi đã nộp thì trả trạng thái hiện tại (idempotent). */
    public function submit(Attempt $a, string $by = 'USER'): array
    {
        if ($a->status !== 'IN_PROGRESS') {
            return ['attempt_id' => $a->id, 'status' => $a->status];
        }
        SocialService::learned($a->user_id); // streak (Module 6)
        $finished = $a->mode === 'FULL_TEST' && $a->current_skill ? [...$a->finished_skills, $a->current_skill] : $a->finished_skills;
        $locked = Attempt::query()->where('id', $a->id)->where('status', 'IN_PROGRESS')->update(['status' => 'GRADING', 'submitted_at' => Time::db(), 'submitted_by' => $by, 'finished_skills' => json_encode($finished)]);
        if (! $locked) {
            return ['attempt_id' => $a->id, 'status' => Attempt::find($a->id)->status];
        }
        $skills = $a->mode === 'FULL_TEST' ? self::SKILL_ORDER : [$a->skill];
        $answers = AttemptAnswer::query()->where('attempt_id', $a->id)->get()->keyBy('question_id');
        $jobs = [];
        foreach ($skills as $skill) {
            $ps = self::partsFull($a->part_ids, $skill);
            if ($skill === 'LISTENING' || $skill === 'READING') {
                $correct = 0;
                $total = 0;
                foreach ($ps as $p) {
                    foreach ($p->groups as $g) {
                        foreach ($g->questions as $q) {
                            $total++;
                            $ans = $answers->get($q->id);
                            $ok = Scoring::isCorrect($g->type, $q->answer_key, $ans?->value, $q->word_limit);
                            $correct += $ok ? 1 : 0;
                            if ($ans) {
                                AttemptAnswer::query()->where(['attempt_id' => $a->id, 'question_id' => $q->id])->update(['correct' => $ok]);
                            }
                        }
                    }
                }
                SkillResult::create(['attempt_id' => $a->id, 'skill' => $skill, 'correct' => $correct, 'total' => $total, 'band' => Scoring::bandFromRaw($skill, $correct, $total), 'ai_generated' => false, 'created_at' => Time::now()]);
            } elseif ($skill === 'WRITING') {
                foreach ($ps as $p) {
                    $jobs[] = ['id' => Crypto::newId(), 'type' => 'AI_GRADE_WRITING', 'ref_id' => $p->id];
                }
            } else {
                $recs = SpeakingRecording::query()->where('attempt_id', $a->id)->pluck('question_id');
                foreach ($recs as $qid) {
                    $jobs[] = ['id' => Crypto::newId(), 'type' => 'AI_STT', 'ref_id' => $qid];
                }
                if ($recs->isEmpty()) {
                    SkillResult::create(['attempt_id' => $a->id, 'skill' => $skill, 'band' => 0, 'ai_generated' => false, 'feedback' => ['comment' => 'Không có bản ghi âm nào được nộp.'], 'created_at' => Time::now()]);
                }
            }
        }
        if ($jobs) {
            foreach ($jobs as $j) {
                AiJob::create($j + ['attempt_id' => $a->id, 'status' => 'QUEUED', 'tries' => 0, 'created_at' => Time::now()]);
            }
            foreach ($jobs as $j) {
                self::enqueueAi($j['id']);
            }

            return ['attempt_id' => $a->id, 'status' => 'GRADING'];
        }

        return ['attempt_id' => $a->id, 'status' => $this->finalize($a->id)];
    }

    /** Khi mọi kỹ năng đã có kết quả: tính band tổng, chuyển GRADED (hoặc AI_FAILED nếu có job lỗi). */
    public function finalize(string $attemptId): string
    {
        $a = Attempt::findOrFail($attemptId);
        if ($a->status !== 'GRADING') {
            return $a->status;
        }
        if (AiJob::query()->where('attempt_id', $attemptId)->where('status', 'FAILED')->exists()) {
            $a->update(['status' => 'AI_FAILED']);

            return 'AI_FAILED';
        }
        $skills = $a->mode === 'FULL_TEST' ? self::SKILL_ORDER : [$a->skill];
        $results = SkillResult::query()->where('attempt_id', $attemptId)->get()->keyBy('skill');
        foreach ($skills as $s) {
            if (! $results->has($s)) {
                return 'GRADING';
            }
        }
        $bands = array_map(fn ($s) => (float) ($results[$s]->band ?? 0), $skills);
        $a->update(['status' => 'GRADED', 'band_overall' => $a->mode === 'FULL_TEST' ? Scoring::overallBand($bands) : $bands[0]]);
        // Thông báo "bài đã chấm xong" cho bài chấm bằng AI (Viết/Nói) — docs/15 ý 12.
        if (AiJob::query()->where('attempt_id', $attemptId)->whereIn('type', ['AI_GRADE_WRITING', 'AI_GRADE_SPEAKING'])->exists()) {
            $title = Exam::query()->where('id', $a->exam_id)->value('title') ?? 'bài thi';
            NotificationService::notify($a->user_id, 'ATTEMPT_GRADED', 'Bài "'.$title.'" đã được chấm xong: band '.number_format((float) $a->band_overall, 1), "/lich-su/ket-qua/{$a->id}/", null, null, ['attempt_id' => $a->id]);
        }

        return 'GRADED';
    }

    public function cancel(Attempt $a): void
    {
        if ($a->status !== 'IN_PROGRESS') {
            throw new ApiError(409, 'ATTEMPT_CLOSED', 'Chỉ hủy được bài đang làm');
        }
        $a->update(['status' => 'CANCELLED']);
    }

    /** Việc định kỳ: hết giờ thì tự nộp với câu trả lời đã lưu gần nhất (submitted_by = TIMER). */
    public function sweepExpired(): int
    {
        $due = Attempt::query()->where('status', 'IN_PROGRESS')->where('deadline_at', '<', Time::db(Time::now()->subSeconds(self::GRACE_SECONDS)))->limit(100)->get();
        foreach ($due as $a) {
            try {
                $a->mode === 'FULL_TEST' && $a->current_skill ? $this->finishSection($a, $a->current_skill, 'TIMER') : $this->submit($a, 'TIMER');
            } catch (Throwable $e) {
                Log::warning("Tự nộp $a->id lỗi: ".$e->getMessage());
            }
        }

        return $due->count();
    }

    /**
     * Việc định kỳ: bài người học đã xóa quá 30 ngày → xóa cứng dữ liệu bài làm (câu trả lời, bài viết,
     * bản ghi âm, ảnh viết tay, đầu ra AI). Giữ dòng lượt làm và điểm kỹ năng cho thống kê tổng hợp ẩn danh.
     */
    public function purgeDeleted(): int
    {
        $list = Attempt::withTrashedAttempts()->where('deleted_at', '<', Time::db(Time::now()->subDays(30)))->whereNotNull('deleted_at')->where('part_ids', '!=', '[]')->limit(200)->get();
        foreach ($list as $a) {
            $uploadIds = array_merge(
                SpeakingRecording::query()->where('attempt_id', $a->id)->pluck('upload_id')->all(),
                WritingAnswer::query()->where('attempt_id', $a->id)->pluck('handwriting_upload_ids')->flatten()->all(),
            );
            DB::transaction(function () use ($a) {
                AttemptAnswer::query()->where('attempt_id', $a->id)->delete();
                WritingAnswer::query()->where('attempt_id', $a->id)->delete();
                SpeakingRecording::query()->where('attempt_id', $a->id)->delete();
                AiJob::query()->where('attempt_id', $a->id)->update(['output' => null]);
                SkillResult::query()->where('attempt_id', $a->id)->update(['feedback' => null, 'criteria' => null]);
            });
            foreach (Upload::query()->whereIn('id', $uploadIds)->get() as $u) {
                try {
                    $this->storage->remove($u->storage_key);
                } catch (Throwable $e) {
                    Log::warning($e->getMessage());
                }
                $u->delete();
            }
            // Đánh dấu đã dọn (part_ids rỗng) để không xử lý lại.
            Attempt::withTrashedAttempts()->where('id', $a->id)->update(['part_ids' => '[]']);
        }

        return $list->count();
    }
}
