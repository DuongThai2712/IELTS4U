<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Middleware\Authenticate;
use App\Models\AiJob;
use App\Models\Attempt;
use App\Models\Exam;
use App\Models\ExamPart;
use App\Models\Question;
use App\Models\SpeakingRecording;
use App\Models\WritingAnswer;
use App\Services\Exams\AttemptsService;
use App\Services\Exams\ResultsService;
use App\Services\RateLimitService;
use App\Services\UploadsService;
use App\Support\ApiError;
use App\Support\Crypto;
use App\Support\Input;
use App\Support\Time;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/** Lượt làm bài (docs/02 mục 4.3–4.5) và kết quả (SCR34, SCR25). */
class AttemptsController extends Controller
{
    private const SKILLS = 'LISTENING,READING,WRITING,SPEAKING';

    public function __construct(
        private AttemptsService $attempts,
        private ResultsService $results,
        private UploadsService $uploads,
        private RateLimitService $rl,
    ) {}

    private function owned(Request $r, string $id): Attempt
    {
        return $this->attempts->owned($this->user($r)['id'], $id);
    }

    public function start(Request $r): JsonResponse
    {
        $d = Input::validate($r->all(), [
            'exam_id' => 'required|string|max:64',
            'mode' => 'required|in:PRACTICE,SIMULATION,FULL_TEST',
            'skill' => 'nullable|in:'.self::SKILLS,
            'part_ids' => 'nullable|array|max:10',
            'part_ids.*' => 'string|max:64',
            // DD04/DD05/DD06: các mốc thời gian; null = "No limit"
            'time_limit_minutes' => 'nullable|integer|min:1|max:180',
        ]);
        $uid = $this->user($r)['id'];
        $this->rl->consume("attempt:start:$uid", 60, 3600);

        return response()->json($this->attempts->start($uid, $d), 201);
    }

    /**
     * Lượt đã nộp của tôi — khối "Lịch sử bài thi" ở SCR34 (limit) và màn Lịch sử SCR33 (page, skill, mode).
     */
    public function mine(Request $r): JsonResponse
    {
        $d = Input::validate($r->query(), ['skill' => 'nullable|in:'.self::SKILLS.',FULL_TEST', 'mode' => 'nullable|in:PRACTICE,SIMULATION,FULL_TEST']);
        $limit = Input::int($r->query('limit') ?? $r->query('page_size'), 5, 1, 50);
        $page = Input::int($r->query('page'), 1, 1, 100000);
        $q = Attempt::query()->where('user_id', $this->user($r)['id'])->whereNotNull('submitted_at')
            ->when($d['skill'] ?? null, fn ($b, $s) => $s === 'FULL_TEST' ? $b->where('mode', 'FULL_TEST') : $b->where('skill', $s))
            ->when($d['mode'] ?? null, fn ($b, $m) => $b->where('mode', $m));
        $total = (clone $q)->count();
        $rows = $q->orderByDesc('submitted_at')->offset(($page - 1) * $limit)->limit($limit)->get();
        $titles = Exam::query()->whereIn('id', $rows->pluck('exam_id'))->pluck('title', 'id');

        return response()->json([
            'data' => $rows->map(fn ($a) => [
                'attempt_id' => $a->id, 'exam_id' => $a->exam_id, 'exam_title' => $titles[$a->exam_id] ?? '', 'mode' => $a->mode, 'skill' => $a->skill, 'status' => $a->status,
                'started_at' => Time::iso($a->started_at), 'submitted_at' => Time::iso($a->submitted_at),
                'duration_seconds' => (int) round(($a->submitted_at->getTimestampMs() - $a->started_at->getTimestampMs()) / 1000), 'band_overall' => $a->band_overall,
            ]),
            'meta' => ['page' => $page, 'page_size' => $limit, 'total' => $total, 'total_pages' => (int) ceil($total / $limit)],
        ]);
    }

    public function show(Request $r, string $id): JsonResponse
    {
        return response()->json($this->attempts->view($this->owned($r, $id)));
    }

    public function save(Request $r, string $id): JsonResponse
    {
        $d = Input::validate($r->all(), [
            'answers' => 'nullable|array|max:100',
            'answers.*.question_id' => 'required|string|max:64',
            'answers.*.value' => 'present',
            'writing' => 'nullable|array|max:2',
            'writing.*.task_id' => 'required|string|max:64',
            'writing.*.text' => 'present|nullable|string|max:20000',
            'client_seq' => 'required|integer|min:1',
        ]);
        foreach ($d['answers'] ?? [] as $i => $x) {
            $v = $x['value'];
            $ok = $v === null || (is_string($v) && mb_strlen($v) <= 200) || (is_array($v) && array_is_list($v) && count($v) <= 10 && ! array_filter($v, fn ($s) => ! is_string($s) || mb_strlen($s) > 50));
            if (! $ok) {
                throw ApiError::validation(["answers.$i.value" => 'Giá trị không hợp lệ']);
            }
        }
        foreach ($d['writing'] ?? [] as $i => $w) {
            $d['writing'][$i]['text'] = (string) ($w['text'] ?? '');
        }

        return response()->json($this->attempts->save($this->owned($r, $id), $d));
    }

    public function finish(Request $r, string $id, string $skill): JsonResponse
    {
        if (! in_array($skill, explode(',', self::SKILLS), true)) {
            throw ApiError::validation(['skill' => 'Kỹ năng không hợp lệ']);
        }

        return response()->json($this->attempts->finishSection($this->owned($r, $id), $skill));
    }

    /** Viết tay: tối đa 4 ảnh/task → job OCR (Claude Haiku 5.5). Văn bản đọc được đưa vào ô soạn thảo để người học sửa trước khi nộp. */
    public function handwriting(Request $r, string $id, string $taskId): JsonResponse
    {
        $d = Input::validate($r->all(), ['upload_ids' => 'required|array|min:1|max:4', 'upload_ids.*' => 'string|max:64']);
        $a = $this->owned($r, $id);
        if ($a->status !== 'IN_PROGRESS' || ($a->current_skill ?? $a->skill) !== 'WRITING') {
            throw new ApiError(409, 'ATTEMPT_CLOSED', 'Bài làm đã đóng');
        }
        $isWriting = ExamPart::query()->join('exam_sections as s', 's.id', '=', 'exam_parts.section_id')->where('exam_parts.id', $taskId)->where('s.skill', 'WRITING')->exists();
        if (! in_array($taskId, $a->part_ids, true) || ! $isWriting) {
            throw ApiError::notFound();
        }
        $uid = $this->user($r)['id'];
        $this->rl->consume("ocr:$uid", 20, 3600, 'Bạn đã gửi ảnh quá nhiều lần. Vui lòng thử lại sau.');
        foreach ($d['upload_ids'] as $up) {
            $this->uploads->own($uid, $up, 'HANDWRITING');
        }
        WritingAnswer::query()->upsert([['attempt_id' => $a->id, 'part_id' => $taskId, 'text' => '', 'handwriting_upload_ids' => json_encode(array_values($d['upload_ids'])), 'ocr_status' => 'PENDING', 'ocr_text' => null, 'ocr_confidence' => null, 'updated_at' => Time::db()]],
            ['attempt_id', 'part_id'], ['handwriting_upload_ids', 'ocr_status', 'ocr_text', 'ocr_confidence', 'updated_at']);
        $jobId = Crypto::newId();
        AiJob::create(['id' => $jobId, 'type' => 'AI_OCR', 'attempt_id' => $a->id, 'ref_id' => $taskId, 'status' => 'QUEUED', 'tries' => 0, 'created_at' => Time::now()]);
        AttemptsService::enqueueAi($jobId);

        return response()->json(['ocr_job_id' => $jobId], 202);
    }

    public function ocrStatus(Request $r, string $id, string $taskId): JsonResponse
    {
        $a = $this->owned($r, $id);
        $w = WritingAnswer::query()->where(['attempt_id' => $a->id, 'part_id' => $taskId])->first() ?? throw ApiError::notFound();

        return response()->json(['status' => $w->ocr_status, 'text' => $w->ocr_text, 'confidence' => $w->ocr_confidence]);
    }

    /** Speaking: ghi lại đè bản cũ cho tới khi nộp. */
    public function recording(Request $r, string $id, string $questionId): JsonResponse
    {
        $d = Input::validate($r->all(), ['upload_id' => 'required|string|max:64', 'duration_ms' => 'required|integer|min:0|max:600000']);
        $a = $this->owned($r, $id);
        if ($a->status !== 'IN_PROGRESS' || ($a->current_skill ?? $a->skill) !== 'SPEAKING') {
            throw new ApiError(409, 'ATTEMPT_CLOSED', 'Bài làm đã đóng');
        }
        $ok = Question::query()->join('question_groups as g', 'g.id', '=', 'questions.group_id')->where('questions.id', $questionId)->where('g.type', 'SPEAKING_QUESTION')->whereIn('g.part_id', $a->part_ids)->exists();
        if (! $ok) {
            throw ApiError::notFound();
        }
        $this->uploads->own($this->user($r)['id'], $d['upload_id'], 'SPEAKING_ANSWER');
        SpeakingRecording::query()->upsert([['attempt_id' => $a->id, 'question_id' => $questionId, 'upload_id' => $d['upload_id'], 'duration_ms' => $d['duration_ms'], 'transcript' => null, 'updated_at' => Time::db()]],
            ['attempt_id', 'question_id'], ['upload_id', 'duration_ms', 'transcript', 'updated_at']);

        return response()->json(['question_id' => $questionId, 'upload_id' => $d['upload_id'], 'duration_ms' => $d['duration_ms']]);
    }

    /** MD05 → MD06. Cần Idempotency-Key; nộp lại trả trạng thái hiện tại. */
    public function submit(Request $r, string $id): JsonResponse
    {
        $key = (string) $r->header('Idempotency-Key');
        if ($key === '' || strlen($key) > 100) {
            throw ApiError::validation(['Idempotency-Key' => 'Thiếu Idempotency-Key']);
        }
        $a = $this->owned($r, $id);
        if ($a->mode === 'FULL_TEST' && $a->status === 'IN_PROGRESS' && $a->current_skill !== 'SPEAKING') {
            return response()->json($this->attempts->finishSection($a, $a->current_skill), 202);
        }

        return response()->json($this->attempts->submit($a, 'USER'), 202);
    }

    public function cancel(Request $r, string $id): Response
    {
        $this->attempts->cancel($this->owned($r, $id));

        return response()->noContent();
    }

    /** Kết quả: chủ bài, hoặc Moderator trở lên (docs/02 mục 5.1 — nút "Xem" ở SCR27). */
    public function result(Request $r, string $id): JsonResponse
    {
        $u = $this->user($r);
        if (Authenticate::ROLE_RANK[$u['role']] >= Authenticate::ROLE_RANK['MODERATOR']) {
            $a = Attempt::query()->where('id', $id)->whereNotNull('submitted_at')->first() ?? throw ApiError::notFound();

            return response()->json($this->results->result($a));
        }

        return response()->json($this->results->result($this->owned($r, $id)));
    }
}
