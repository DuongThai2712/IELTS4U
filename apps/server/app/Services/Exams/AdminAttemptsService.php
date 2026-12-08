<?php

namespace App\Services\Exams;

use App\Models\AiJob;
use App\Models\Attempt;
use App\Models\SkillResult;
use App\Services\SecurityEventsService;
use App\Support\ApiError;
use App\Support\Time;
use Illuminate\Support\Facades\DB;

/**
 * SCR27 · thao tác quản trị trên bài đã nộp (docs/14 ý 7–8, chủ dự án duyệt vòng 24):
 * chấm lại AI (Viết/Nói), sửa điểm thủ công có lý do (C03), xóa (chỉ Admin). Mọi thao tác đều ghi nhật ký.
 */
class AdminAttemptsService
{
    public const AI_SKILLS = ['WRITING', 'SPEAKING'];

    public function __construct(private AttemptsService $attempts, private SecurityEventsService $events) {}

    public static function code(Attempt $a): string
    {
        return 'B-'.$a->seq;
    }

    public function find(string $id): Attempt
    {
        $a = Attempt::query()->where('id', $id)->whereNotNull('submitted_at')->first();

        return $a ?? throw ApiError::notFound();
    }

    /** Các kỹ năng chấm bằng AI có trong bài. */
    public static function aiSkills(Attempt $a): array
    {
        $skills = $a->mode === 'FULL_TEST' ? AttemptsService::SKILL_ORDER : [$a->skill];

        return array_values(array_filter($skills, fn ($s) => in_array($s, self::AI_SKILLS, true) && AttemptsService::partsFull($a->part_ids, $s)->isNotEmpty()));
    }

    /**
     * Chấm lại AI: xóa điểm Viết/Nói cũ, đưa lại các job chấm (và job OCR/STT lỗi) vào hàng đợi.
     * Job chấm Nói chỉ chạy sau khi mọi bản ghi âm đã chuyển thành chữ (STT); nếu STT còn lỗi, job chấm được tạo lại khi STT xong.
     */
    public function regrade(Attempt $a, array $actor, string $ip): Attempt
    {
        if (! in_array($a->status, ['GRADED', 'AI_FAILED'], true)) {
            throw new ApiError(409, 'INVALID_STATE', $a->status === 'GRADING' ? 'Bài đang được chấm' : 'Bài chưa nộp');
        }
        $skills = self::aiSkills($a);
        if (! $skills) {
            throw new ApiError(409, 'NOT_AI_GRADED', 'Bài này không có phần Viết hoặc Nói để chấm lại');
        }
        $queue = [];
        DB::transaction(function () use ($a, $skills, &$queue) {
            SkillResult::query()->where('attempt_id', $a->id)->whereIn('skill', $skills)->delete();
            $jobs = AiJob::query()->where('attempt_id', $a->id)->get();
            $sttPending = $jobs->contains(fn ($j) => $j->type === 'AI_STT' && $j->status !== 'DONE');
            $reset = ['status' => 'QUEUED', 'tries' => 0, 'output' => null, 'error' => null, 'finished_at' => null];
            foreach ($jobs as $j) {
                $grade = ($j->type === 'AI_GRADE_WRITING' && in_array('WRITING', $skills, true)) || ($j->type === 'AI_GRADE_SPEAKING' && in_array('SPEAKING', $skills, true));
                if ($j->type === 'AI_GRADE_SPEAKING' && $sttPending) {
                    $j->delete();
                } elseif ($grade || (in_array($j->type, ['AI_STT', 'AI_OCR'], true) && $j->status === 'FAILED')) {
                    $j->update($j->type === 'AI_STT' || $j->type === 'AI_OCR' ? array_diff_key($reset, ['output' => 1]) : $reset);
                    $queue[] = $j->id;
                }
            }
            $a->update(['status' => 'GRADING', 'band_overall' => null]);
        });
        foreach ($queue as $id) {
            AttemptsService::enqueueAi($id);
        }
        $this->events->audit('ATTEMPT_REGRADE', $actor['id'], 'attempt', $a->id, ['target_label' => self::code($a).' · '.implode(', ', $skills)], $ip);

        return $a->fresh();
    }

    /**
     * Sửa điểm thủ công (C03): chỉ phần Viết/Nói; bắt buộc lý do; người học thấy điểm mới.
     * Bài "Lỗi chấm AI" được chuyển sang "Đã chấm" khi mọi kỹ năng đều có điểm.
     */
    public function override(Attempt $a, array $d, array $actor, string $ip): Attempt
    {
        if (! in_array($a->status, ['GRADED', 'AI_FAILED'], true)) {
            throw new ApiError(409, 'INVALID_STATE', 'Chỉ sửa điểm bài đã chấm xong hoặc chấm lỗi');
        }
        if (! in_array($d['skill'], self::aiSkills($a), true)) {
            throw ApiError::validation(['skill' => 'Bài này không có phần thi này']);
        }
        $old = SkillResult::query()->where(['attempt_id' => $a->id, 'skill' => $d['skill']])->first();
        $before = $old ? ['band' => $old->band, 'criteria' => $old->criteria] : null;
        DB::transaction(function () use ($a, $d, $actor, $old) {
            $feedback = (array) ($old?->feedback ?? []);
            $feedback['override'] = ['by' => $actor['id'], 'at' => Time::iso(Time::now()), 'reason' => $d['reason'], 'comment' => $d['comment'] ?? null];
            SkillResult::query()->updateOrInsert(['attempt_id' => $a->id, 'skill' => $d['skill']], [
                'band' => $d['band'], 'criteria' => isset($d['criteria']) ? json_encode($d['criteria']) : ($old ? json_encode($old->criteria) : null),
                'feedback' => json_encode($feedback, JSON_UNESCAPED_UNICODE), 'ai_generated' => false, 'created_at' => $old ? Time::db($old->created_at) : Time::db(),
            ]);
            $this->recompute($a);
        });
        $a = $a->fresh();
        $this->events->audit('SCORE_OVERRIDE', $actor['id'], 'attempt', $a->id, ['target_label' => self::code($a).' · '.$d['skill'].' → '.number_format((float) $d['band'], 1),
            'reason' => $d['reason'], 'before' => $before, 'after' => ['band' => (float) $d['band'], 'criteria' => $d['criteria'] ?? ($before['criteria'] ?? null)]], $ip);

        return $a;
    }

    /** Tính lại band Overall sau khi sửa điểm. */
    private function recompute(Attempt $a): void
    {
        $skills = $a->mode === 'FULL_TEST' ? AttemptsService::SKILL_ORDER : [$a->skill];
        $res = SkillResult::query()->where('attempt_id', $a->id)->get()->keyBy('skill');
        foreach ($skills as $s) {
            if (! isset($res[$s]) || $res[$s]->band === null) {
                return;
            }
        }
        $bands = array_map(fn ($s) => (float) $res[$s]->band, $skills);
        $a->update(['status' => 'GRADED', 'band_overall' => $a->mode === 'FULL_TEST' ? Scoring::overallBand($bands) : $bands[0]]);
    }

    /** Xóa (Admin): xóa mềm như người học xóa; dữ liệu bài làm bị dọn sau 30 ngày. */
    public function delete(Attempt $a, array $actor, string $ip): void
    {
        $a->update(['deleted_at' => Time::now()]);
        $this->events->audit('ATTEMPT_DELETE', $actor['id'], 'attempt', $a->id, ['target_label' => self::code($a)], $ip);
    }
}
