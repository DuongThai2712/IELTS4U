<?php

namespace App\Services\Exams;

use App\Models\AiJob;
use App\Models\Attempt;
use App\Models\AttemptAnswer;
use App\Models\Exam;
use App\Models\SkillResult;
use App\Models\SpeakingRecording;
use App\Models\Upload;
use App\Models\WritingAnswer;
use App\Services\StorageService;
use App\Support\Time;

/** Dữ liệu cho SCR34 (tổng quan) và SCR25 (chi tiết từng kỹ năng). Đáp án đúng chỉ trả sau khi đã nộp. */
class ResultsService
{
    public function __construct(private StorageService $storage) {}

    public function examSummary(Exam $e): array
    {
        return [
            'id' => $e->id, 'title' => $e->title, 'source' => $e->source,
            'cover_url' => $e->cover_key ? $this->storage->signedUrl($e->cover_key, StorageService::imageMime($e->cover_key), 3600)['url'] : null,
            'rating_avg' => $e->rating_count ? round($e->rating_sum / $e->rating_count, 1) : null,
            'rating_count' => $e->rating_count, 'attempt_count' => $e->attempt_count, 'published_at' => Time::iso($e->published_at),
        ];
    }

    public function result(Attempt $a): array
    {
        $base = [
            'attempt_id' => $a->id,
            'status' => $a->status,
            'mode' => $a->mode,
            'skill' => $a->skill,
            'exam' => $this->examSummary(Exam::findOrFail($a->exam_id)),
            'started_at' => Time::iso($a->started_at),
            'submitted_at' => Time::iso($a->submitted_at),
            'duration_seconds' => $a->submitted_at ? (int) round(($a->submitted_at->getTimestampMs() - $a->started_at->getTimestampMs()) / 1000) : null,
            'time_limit_seconds' => $a->time_limit_minutes ? $a->time_limit_minutes * 60 : null,
            'band_overall' => $a->band_overall,
        ];
        if (in_array($a->status, ['IN_PROGRESS', 'CANCELLED'], true)) {
            return $base + ['skills' => []];
        }
        $results = SkillResult::query()->where('attempt_id', $a->id)->get()->keyBy('skill');
        $answers = AttemptAnswer::query()->where('attempt_id', $a->id)->get()->keyBy('question_id');
        $writing = WritingAnswer::query()->where('attempt_id', $a->id)->get()->keyBy('part_id');
        $recs = SpeakingRecording::query()->where('attempt_id', $a->id)->get()->keyBy('question_id');
        $jobs = AiJob::query()->where('attempt_id', $a->id)->where('status', 'DONE')->whereIn('type', ['AI_GRADE_WRITING', 'AI_GRADE_SPEAKING'])->get();
        $skills = [];
        foreach (AttemptsService::SKILL_ORDER as $skill) {
            $ps = AttemptsService::partsFull($a->part_ids, $skill);
            if ($ps->isEmpty()) {
                continue;
            }
            $r = $results->get($skill);
            $head = ['skill' => $skill, 'band' => $r?->band, 'correct' => $r?->correct, 'total' => $r?->total, 'criteria' => $r?->criteria, 'feedback' => $r?->feedback, 'ai_generated' => (bool) $r?->ai_generated, 'graded' => (bool) $r];
            if ($skill === 'LISTENING' || $skill === 'READING') {
                $skills[] = $head + ['parts' => $ps->map(fn ($p) => [
                    'order' => $p->order, 'title' => $p->title,
                    'questions' => $p->groups->flatMap(fn ($g) => $g->questions->map(function ($q) use ($answers) {
                        $k = $q->answer_key ?? [];
                        $ans = $answers->get($q->id);

                        return ['number' => $q->number, 'your_answer' => $ans?->value, 'correct_answer' => $k['accept'][0] ?? $k['choice'] ?? $k['choices'] ?? null, 'accepted' => $k['accept'] ?? null, 'correct' => (bool) $ans?->correct];
                    }))->values(),
                ])->values()];
            } elseif ($skill === 'WRITING') {
                $skills[] = $head + ['tasks' => $ps->map(function ($p) use ($jobs, $writing) {
                    $out = $jobs->first(fn ($j) => $j->type === 'AI_GRADE_WRITING' && $j->ref_id === $p->id)?->output;

                    return [
                        'task_id' => $p->id, 'order' => $p->order, 'title' => $p->title, 'prompt' => $p->stimulus['prompt'] ?? null,
                        'text' => $writing->get($p->id)?->text ?? '', 'band' => isset($out['band']) ? (float) $out['band'] : null, 'criteria' => $out['criteria'] ?? null,
                        'strengths' => $out['strengths'] ?? [], 'improvements' => $out['improvements'] ?? [], 'suggestions' => $out['suggestions'] ?? [],
                    ];
                })->values()];
            } else {
                $perPart = collect($jobs->first(fn ($j) => $j->type === 'AI_GRADE_SPEAKING')?->output['per_part'] ?? []);
                $skills[] = $head + ['parts' => $ps->map(fn ($p) => [
                    'order' => $p->order, 'title' => $p->title, 'band' => $perPart->firstWhere('part', $p->order)['band'] ?? null,
                    'questions' => $p->groups->flatMap(fn ($g) => $g->questions)->map(function ($q) use ($recs) {
                        $rec = $recs->get($q->id);
                        $up = $rec ? Upload::find($rec->upload_id) : null;

                        return ['number' => $q->number, 'prompt' => $q->prompt, 'duration_ms' => $rec?->duration_ms, 'transcript' => $rec?->transcript, 'audio_url' => $up ? $this->storage->signedUrl($up->storage_key, $up->mime, 3600)['url'] : null];
                    })->values(),
                ])->values()];
            }
        }

        return $base + ['skills' => $skills];
    }
}
