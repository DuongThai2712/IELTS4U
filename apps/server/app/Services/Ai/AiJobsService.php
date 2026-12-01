<?php

namespace App\Services\Ai;

use App\Models\AiJob;
use App\Models\Attempt;
use App\Models\ExamPart;
use App\Models\SkillResult;
use App\Models\SpeakingRecording;
use App\Models\Upload;
use App\Models\WritingAnswer;
use App\Services\Exams\AttemptsService;
use App\Services\Exams\Scoring;
use App\Services\StorageService;
use App\Support\Time;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\Log;
use Throwable;

/** Xử lý job AI (docs/02 mục 10.2). Mỗi job lưu model_version và usage để kiểm toán / chấm lại; điểm AI luôn kèm ai_generated. */
class AiJobsService
{
    public function __construct(
        private StorageService $storage,
        private AttemptsService $attempts,
        private ClaudeService $claude,
        private SttService $stt,
    ) {}

    /** @return array{0:string,1:string} [data, mime] */
    private function img(string $uploadId): array
    {
        $u = Upload::findOrFail($uploadId);

        return [$this->storage->get($u->storage_key), $u->mime];
    }

    /** Chạy 1 job. Ném lỗi để hàng đợi thử lại; PermanentAiError hoặc lần thử cuối thì đánh dấu lỗi luôn. */
    public function run(string $id, int $attemptNo, int $maxAttempts): void
    {
        $job = AiJob::find($id);
        if (! $job || $job->status === 'DONE') {
            return;
        }
        $job->update(['status' => 'RUNNING', 'tries' => $job->tries + 1]);
        try {
            [$output, $usage, $model] = $this->exec($job);
            $job->update(['status' => 'DONE', 'output' => $output, 'usage' => $usage, 'model_version' => $model, 'finished_at' => Time::now(), 'error' => null]);
        } catch (Throwable $e) {
            $last = $e instanceof PermanentAiError || $attemptNo >= $maxAttempts;
            Log::warning("Job $job->type $id lỗi (lần $attemptNo/$maxAttempts): ".$e->getMessage());
            $job->update(['status' => $last ? 'FAILED' : 'QUEUED', 'error' => mb_substr($e->getMessage(), 0, 500), 'finished_at' => $last ? Time::now() : null]);
            if ($last) {
                $this->failed($job);

                return;
            }
            throw $e;
        }
        // Bước sau là idempotent; lỗi ở đây không chạy lại AI (tránh tốn phí), chỉ ghi log.
        try {
            $this->after($job->fresh());
        } catch (Throwable $e) {
            Log::error("Hậu xử lý job $id lỗi: ".$e->getMessage());
        }
    }

    private function exec(AiJob $job): array
    {
        switch ($job->type) {
            case 'AI_OCR':
                $w = WritingAnswer::query()->where(['attempt_id' => $job->attempt_id, 'part_id' => $job->ref_id])->firstOrFail();

                return $this->claude->ocr(array_map(fn ($u) => $this->img($u), $w->handwriting_upload_ids));
            case 'AI_STT':
                $rec = SpeakingRecording::query()->where(['attempt_id' => $job->attempt_id, 'question_id' => $job->ref_id])->firstOrFail();
                $up = Upload::findOrFail($rec->upload_id);
                $t = $this->stt->transcribe($this->storage->get($up->storage_key), $up->mime);

                return [$t, ['audio_seconds' => $t['audio_seconds']], $t['provider']];
            case 'AI_GRADE_WRITING':
                $part = ExamPart::findOrFail($job->ref_id);
                $st = $part->stimulus ?? [];
                $text = WritingAnswer::query()->where(['attempt_id' => $job->attempt_id, 'part_id' => $part->id])->value('text') ?? '';
                if (trim($text) === '') {
                    return [['band' => 0, 'criteria' => null, 'word_count' => 0, 'strengths' => [], 'improvements' => ['Bạn chưa viết bài cho task này.'], 'suggestions' => []], null, 'none'];
                }
                $image = isset($st['imageKey']) ? [$this->storage->get($st['imageKey']), StorageService::imageMime($st['imageKey'])] : null;
                [$out, $usage, $model] = $this->claude->gradeWriting(['number' => $part->order === 1 ? 1 : 2, 'prompt' => $st['prompt'] ?? $part->title, 'image' => $image, 'text' => $text]);
                $c = $out['criteria'];
                $out['word_count'] = count(preg_split('/\s+/', trim($text)));
                // Điểm 1 task = trung bình 4 tiêu chí, làm tròn XUỐNG tới 0.5 (cách chấm Writing của IELTS).
                $out['band'] = Scoring::floorHalf(($c['task']['band'] + $c['coherence']['band'] + $c['lexical']['band'] + $c['grammar']['band']) / 4);

                return [$out, $usage, $model];
            case 'AI_GRADE_SPEAKING':
                $a = Attempt::findOrFail($job->attempt_id);
                $parts = AttemptsService::partsFull($a->part_ids, 'SPEAKING');
                $recs = SpeakingRecording::query()->where('attempt_id', $a->id)->get()->keyBy('question_id');
                $input = $parts->map(fn ($p) => [
                    'order' => $p->order, 'title' => $p->title,
                    'questions' => $p->groups->flatMap(fn ($g) => $g->questions)->map(function ($q) use ($recs) {
                        $r = $recs->get($q->id);
                        $ws = $r?->words ?? [];

                        return ['prompt' => $q->prompt, 'transcript' => $r?->transcript ?? '', 'seconds' => (int) round(($r?->duration_ms ?? 0) / 1000), 'confidence' => $ws ? round(array_sum(array_column($ws, 'conf')) / count($ws), 2) : null];
                    })->values()->all(),
                ])->values()->all();
                [$out, $usage, $model] = $this->claude->gradeSpeaking($input);
                $c = $out['criteria'];
                $out['band'] = Scoring::overallBand([$c['fluency']['band'], $c['lexical']['band'], $c['grammar']['band'], $c['pronunciation']['band']]);

                return [$out, $usage, $model];
            case 'AI_PARSE_EXAM':
                $c = \App\Models\Content::findOrFail($job->ref_id);
                $blocks = [];
                foreach (Upload::query()->whereIn('id', $c->attachment_upload_ids ?? [])->get() as $u) {
                    $buf = $this->storage->get($u->storage_key);
                    if (str_starts_with($u->mime, 'image/')) {
                        $blocks[] = ['type' => 'image', 'source' => ['type' => 'base64', 'mediaType' => $u->mime, 'data' => base64_encode($buf)]];
                    } elseif ($u->mime === 'application/pdf') {
                        $blocks[] = ['type' => 'document', 'source' => ['type' => 'base64', 'mediaType' => 'application/pdf', 'data' => base64_encode($buf)], 'title' => $u->original_name ?? 'de-thi.pdf'];
                    } elseif (str_contains($u->mime, 'wordprocessingml')) {
                        $blocks[] = ['type' => 'document', 'source' => ['type' => 'text', 'mediaType' => 'text/plain', 'data' => mb_substr(\App\Support\Docx::text($buf), 0, 200000)], 'title' => $u->original_name ?? 'de-thi.docx'];
                    }
                }
                if (! $blocks) {
                    throw new PermanentAiError('Không có tệp PDF, DOCX hoặc ảnh để phân giải');
                }

                return $this->claude->parseExam($blocks);
        }
        throw new PermanentAiError("Loại job không hỗ trợ: $job->type");
    }

    /** Bước tiếp theo sau khi 1 job xong. */
    private function after(AiJob $job): void
    {
        $out = $job->output ?? [];
        if ($job->type === 'AI_OCR') {
            WritingAnswer::query()->where(['attempt_id' => $job->attempt_id, 'part_id' => $job->ref_id])->update(['ocr_status' => 'DONE', 'ocr_text' => (string) ($out['text'] ?? ''), 'ocr_confidence' => (float) ($out['confidence'] ?? 0)]);

            return;
        }
        if ($job->type === 'AI_STT') {
            SpeakingRecording::query()->where(['attempt_id' => $job->attempt_id, 'question_id' => $job->ref_id])->update(['transcript' => (string) ($out['transcript'] ?? ''), 'words' => json_encode($out['words'] ?? [])]);
            $pending = AiJob::query()->where(['attempt_id' => $job->attempt_id, 'type' => 'AI_STT'])->where('status', '!=', 'DONE')->exists();
            if (! $pending) {
                $id = "spk_$job->attempt_id";
                try {
                    AiJob::create(['id' => $id, 'type' => 'AI_GRADE_SPEAKING', 'attempt_id' => $job->attempt_id, 'status' => 'QUEUED', 'tries' => 0, 'created_at' => Time::now()]);
                    AttemptsService::enqueueAi($id);
                } catch (UniqueConstraintViolationException) {
                    // Job chấm Speaking đã được tạo bởi job STT khác.
                }
            }

            return;
        }
        if ($job->type === 'AI_GRADE_WRITING') {
            $all = AiJob::query()->where(['attempt_id' => $job->attempt_id, 'type' => 'AI_GRADE_WRITING'])->get();
            if ($all->contains(fn ($j) => $j->status !== 'DONE')) {
                return;
            }
            $orders = ExamPart::query()->whereIn('id', $all->pluck('ref_id'))->pluck('order', 'id');
            // Writing: Task 2 tính gấp đôi Task 1.
            $sum = 0;
            $weight = 0;
            foreach ($all as $j) {
                $w = ($orders[$j->ref_id] ?? 2) === 1 ? 1 : 2;
                $sum += (float) $j->output['band'] * $w;
                $weight += $w;
            }
            $this->createResult(['attempt_id' => $job->attempt_id, 'skill' => 'WRITING', 'band' => Scoring::overallBand([$sum / $weight]), 'ai_generated' => true, 'feedback' => ['tasks' => $all->map(fn ($j) => ['task_id' => $j->ref_id, 'band' => $j->output['band']])->values()->all()]]);
            $this->attempts->finalize($job->attempt_id);

            return;
        }
        if ($job->type === 'AI_GRADE_SPEAKING') {
            $this->createResult(['attempt_id' => $job->attempt_id, 'skill' => 'SPEAKING', 'band' => $out['band'], 'ai_generated' => true, 'criteria' => $out['criteria'], 'feedback' => ['per_part' => $out['per_part'], 'comment' => $out['comment'], 'strengths' => $out['strengths'], 'improvements' => $out['improvements'], 'suggestions' => $out['suggestions']]]);
            $this->attempts->finalize($job->attempt_id);
        }
    }

    /** Tạo kết quả kỹ năng một lần duy nhất (an toàn khi hai job cùng hoàn tất). */
    private function createResult(array $data): void
    {
        try {
            SkillResult::create($data + ['created_at' => Time::now()]);
        } catch (UniqueConstraintViolationException) {
        }
    }

    private function failed(AiJob $job): void
    {
        if ($job->type === 'AI_OCR') {
            WritingAnswer::query()->where(['attempt_id' => $job->attempt_id, 'part_id' => $job->ref_id])->update(['ocr_status' => 'FAILED']);

            return;
        }
        if ($job->attempt_id) {
            $this->attempts->finalize($job->attempt_id);
        }
    }
}
