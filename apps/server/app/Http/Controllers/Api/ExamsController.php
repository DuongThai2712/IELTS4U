<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Attempt;
use App\Models\Exam;
use App\Models\ExamReview;
use App\Models\User;
use App\Services\Exams\AttemptsService;
use App\Services\Exams\ResultsService;
use App\Support\ApiError;
use App\Support\Input;
use App\Support\Time;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** SCR21 danh sách đề, SCR22 tổng quan đề, SCR37b đánh giá đề. */
class ExamsController extends Controller
{
    public function __construct(private ResultsService $results) {}

    /** Kỹ năng của đề: thời lượng, các part, số câu. */
    private function skills(array $examIds): array
    {
        $rows = DB::table('exam_sections as s')->join('exam_parts as p', 'p.section_id', '=', 's.id')
            ->leftJoin('question_groups as g', 'g.part_id', '=', 'p.id')->leftJoin('questions as q', 'q.group_id', '=', 'g.id')
            ->whereIn('s.exam_id', $examIds)->groupBy('s.exam_id', 's.skill', 's.duration_minutes', 'p.id', 'p.order', 'p.title')
            ->orderBy('p.order')->get(['s.exam_id', 's.skill', 's.duration_minutes', 'p.id', 'p.order', 'p.title', DB::raw('count(q.id) as n')]);
        $out = [];
        foreach ($examIds as $id) {
            $out[$id] = [];
            foreach (AttemptsService::SKILL_ORDER as $skill) {
                $ps = $rows->where('exam_id', $id)->where('skill', $skill)->values();
                if ($ps->isEmpty()) {
                    continue;
                }
                $out[$id][] = [
                    'skill' => $skill, 'duration_minutes' => (int) $ps[0]->duration_minutes,
                    'parts' => $ps->map(fn ($p) => ['id' => $p->id, 'order' => (int) $p->order, 'title' => $p->title, 'questions' => (int) $p->n])->all(),
                    'questions' => (int) $ps->sum('n'),
                ];
            }
        }

        return $out;
    }

    /** Trạng thái riêng của người đang xem: NOT_STARTED | IN_PROGRESS | COMPLETED (DD02). */
    private function statuses(string $userId, array $examIds): array
    {
        $m = [];
        foreach (Attempt::query()->where('user_id', $userId)->whereIn('exam_id', $examIds)->where('status', '!=', 'CANCELLED')->get(['exam_id', 'status']) as $a) {
            if ($a->status === 'IN_PROGRESS') {
                $m[$a->exam_id] = 'IN_PROGRESS';
            } else {
                $m[$a->exam_id] ??= 'COMPLETED';
            }
        }

        return $m;
    }

    /** Thanh tiến độ thẻ đề (SCR21): số kỹ năng đã nộp ít nhất 1 lần / số kỹ năng của đề. */
    private function progress(string $userId, array $examIds): array
    {
        $m = [];
        foreach (Attempt::query()->where('user_id', $userId)->whereIn('exam_id', $examIds)->whereNotNull('submitted_at')->get(['exam_id', 'skill', 'finished_skills', 'mode']) as $a) {
            foreach ($a->mode === 'FULL_TEST' ? $a->finished_skills : [$a->skill] as $s) {
                $m[$a->exam_id][$s] = true;
            }
        }

        return $m;
    }

    public function index(Request $r): JsonResponse
    {
        $d = Input::validate($r->query(), [
            'q' => 'nullable|string|max:100',
            'source' => 'nullable|in:CAMBRIDGE_IELTS,CAMBRIDGE_PRACTICE_PLUS,IELTS_TRAINER,ACTUAL_TEST',
            'status' => 'nullable|in:NOT_STARTED,IN_PROGRESS,COMPLETED',
            'sort' => 'nullable|in:newest,oldest,title_asc,title_desc',
        ]);
        $page = Input::int($r->query('page'), 1, 1, 100000);
        $size = Input::int($r->query('page_size'), 12, 1, 50);
        $uid = $this->user($r)['id'];
        $q = Exam::query()->where('status', 'PUBLISHED')->where('published_at', '<=', Time::db())
            ->when($d['source'] ?? null, fn ($b, $s) => $b->where('source', $s))
            ->when(trim($d['q'] ?? ''), fn ($b, $s) => $b->where('title', 'like', '%'.addcslashes($s, '%_\\').'%'));
        if ($st = $d['status'] ?? null) {
            $mine = Attempt::query()->where('user_id', $uid)->where('status', '!=', 'CANCELLED')->get(['exam_id', 'status']);
            $inProg = $mine->where('status', 'IN_PROGRESS')->pluck('exam_id')->unique();
            $done = $mine->where('status', '!=', 'IN_PROGRESS')->pluck('exam_id')->unique();
            $q = match ($st) {
                'IN_PROGRESS' => $q->whereIn('id', $inProg),
                'COMPLETED' => $q->whereIn('id', $done->diff($inProg)),
                default => $q->whereNotIn('id', $inProg->merge($done)),
            };
        }
        $sort = $d['sort'] ?? 'newest';
        $q = match ($sort) {
            'newest' => $q->orderByDesc('published_at'), 'oldest' => $q->orderBy('published_at'), 'title_asc' => $q->orderBy('title'), default => $q->orderByDesc('title')
        };
        $total = (clone $q)->count();
        $rows = $q->offset(($page - 1) * $size)->limit($size)->get();
        $ids = $rows->pluck('id')->all();
        $skills = $this->skills($ids);
        $st = $this->statuses($uid, $ids);
        $prog = $this->progress($uid, $ids);

        return response()->json([
            'data' => $rows->map(fn ($e) => $this->results->examSummary($e) + ['skills' => $skills[$e->id], 'status' => $st[$e->id] ?? 'NOT_STARTED', 'my_progress_percent' => (int) round(count($prog[$e->id] ?? []) / max(1, count($skills[$e->id])) * 100)]),
            'meta' => ['page' => $page, 'page_size' => $size, 'total' => $total, 'total_pages' => (int) ceil($total / $size)],
        ]);
    }

    /** SCR22 tổng quan. my_progress_percent = số kỹ năng đã xong của lượt Full Test đang làm / 4. */
    public function show(Request $r, string $id): JsonResponse
    {
        $e = Exam::query()->where('id', $id)->where('status', 'PUBLISHED')->where('published_at', '<=', Time::db())->first() ?? throw ApiError::notFound();
        $uid = $this->user($r)['id'];
        $full = Attempt::query()->where(['user_id' => $uid, 'exam_id' => $id, 'mode' => 'FULL_TEST', 'status' => 'IN_PROGRESS'])->first();
        $inProgress = Attempt::query()->where(['user_id' => $uid, 'exam_id' => $id, 'status' => 'IN_PROGRESS'])->get();
        // Biểu tượng chìa khóa (SCR22): mở kết quả lượt đã nộp gần nhất của từng kỹ năng.
        $last = [];
        foreach (Attempt::query()->where(['user_id' => $uid, 'exam_id' => $id])->whereNotNull('submitted_at')->orderByDesc('submitted_at')->get() as $a) {
            foreach ($a->mode === 'FULL_TEST' ? AttemptsService::SKILL_ORDER : [$a->skill] as $s) {
                $last[$s] ??= $a->id;
            }
        }

        return response()->json($this->results->examSummary($e) + [
            'skills' => $this->skills([$id])[$id],
            'my_progress_percent' => $full ? (int) round(count($full->finished_skills) / 4 * 100) : 0,
            'last_attempt_by_skill' => (object) $last,
            'in_progress' => $inProgress->map(fn ($a) => ['attempt_id' => $a->id, 'mode' => $a->mode, 'skill' => $a->skill])->values(),
        ]);
    }

    /** SCR37b: chỉ người đã nộp ít nhất 1 bài của đề mới đánh giá được; mỗi người 1 đánh giá, sửa được. */
    public function review(Request $r, string $id): JsonResponse
    {
        $d = Input::validate($r->all(), ['stars' => 'required|integer|min:1|max:5', 'comment' => 'nullable|string|max:1000']);
        $uid = $this->user($r)['id'];
        if (! Attempt::query()->where(['user_id' => $uid, 'exam_id' => $id])->whereNotNull('submitted_at')->exists()) {
            throw new ApiError(403, 'REVIEW_NOT_ALLOWED', 'Bạn cần nộp ít nhất 1 bài của đề này trước khi đánh giá');
        }
        $comment = isset($d['comment']) ? trim($d['comment']) : null;
        DB::transaction(function () use ($id, $uid, $d, $comment) {
            $old = ExamReview::query()->where(['exam_id' => $id, 'user_id' => $uid])->lockForUpdate()->first();
            $now = Time::db();
            if ($old) {
                ExamReview::query()->where(['exam_id' => $id, 'user_id' => $uid])->update(['stars' => $d['stars'], 'comment' => $comment, 'updated_at' => $now]);
                Exam::query()->where('id', $id)->increment('rating_sum', $d['stars'] - $old->stars);
            } else {
                ExamReview::query()->insert(['exam_id' => $id, 'user_id' => $uid, 'stars' => $d['stars'], 'comment' => $comment, 'created_at' => $now, 'updated_at' => $now]);
                Exam::query()->where('id', $id)->update(['rating_sum' => DB::raw('rating_sum + '.(int) $d['stars']), 'rating_count' => DB::raw('rating_count + 1')]);
            }
        });

        return response()->json(['stars' => $d['stars'], 'comment' => $comment]);
    }

    public function reviews(Request $r, string $id): JsonResponse
    {
        $page = Input::int($r->query('page'), 1, 1, 100000);
        $rows = ExamReview::query()->where('exam_id', $id)->orderByDesc('updated_at')->offset(($page - 1) * 20)->limit(20)->get();
        $users = User::query()->whereIn('id', $rows->pluck('user_id'))->get(['id', 'full_name', 'display_name'])->keyBy('id');

        return response()->json(['data' => $rows->map(fn ($v) => ['stars' => $v->stars, 'comment' => $v->comment, 'author' => $users[$v->user_id]->display_name ?? $users[$v->user_id]->full_name, 'updated_at' => Time::iso($v->updated_at)])]);
    }
}
