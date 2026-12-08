<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Attempt;
use App\Models\Exam;
use App\Services\Exams\ResultsService;
use App\Support\ApiError;
use App\Support\Input;
use App\Support\Time;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/** SCR33 · Lịch sử bài thi (docs/02 mục 5.2): danh sách bài đã nộp kèm tóm tắt, và xóa bài khỏi lịch sử (MD09). */
class MeAttemptsController extends Controller
{
    private const PAGE_SIZE = 10;

    public function __construct(private ResultsService $results) {}

    public function index(Request $r): JsonResponse
    {
        $d = Input::validate($r->query(), [
            'skill' => 'nullable|in:ALL,LISTENING,READING,WRITING,SPEAKING',
            'q' => 'nullable|string|max:100',
            'from' => 'nullable|date_format:Y-m-d',
            'to' => 'nullable|date_format:Y-m-d|after_or_equal:from',
        ], ['to.after_or_equal' => 'Ngày kết thúc phải sau ngày bắt đầu']);
        $page = Input::int($r->query('page'), 1, 1, 100000);
        $uid = $this->user($r)['id'];

        $base = fn (): Builder => Attempt::query()->where('user_id', $uid)->whereNotNull('submitted_at');
        // Lọc theo khoảng ngày (giờ Việt Nam, UTC+7) và tên đề.
        $filtered = $base()
            ->when(($d['skill'] ?? 'ALL') !== 'ALL', fn ($b) => $b->where(fn ($w) => $w->where('skill', $d['skill'])->orWhere('mode', 'FULL_TEST')))
            ->when($d['from'] ?? null, fn ($b, $f) => $b->where('submitted_at', '>=', Time::db(CarbonImmutable::parse("{$f}T00:00:00+07:00"))))
            ->when($d['to'] ?? null, fn ($b, $t) => $b->where('submitted_at', '<', Time::db(CarbonImmutable::parse("{$t}T00:00:00+07:00")->addDay())))
            ->when(trim($d['q'] ?? ''), fn ($b, $q) => $b->whereIn('exam_id', Exam::query()->where('title', 'like', '%'.addcslashes($q, '%_\\').'%')->select('id')));
        $total = (clone $filtered)->count();
        $rows = $filtered->orderByDesc('submitted_at')->offset(($page - 1) * self::PAGE_SIZE)->limit(self::PAGE_SIZE)->get();
        $exams = Exam::query()->whereIn('id', $rows->pluck('exam_id'))->get()->keyBy('id');

        // Thẻ tổng quan tính trên toàn bộ lịch sử (không theo bộ lọc).
        $all = $base()->whereNotNull('band_overall');
        $count = $base()->count();

        return response()->json([
            'data' => $rows->map(function (Attempt $a) use ($exams) {
                $e = $exams->get($a->exam_id);

                return [
                    'attempt_id' => $a->id,
                    'exam' => $e ? ['id' => $e->id, 'title' => $e->title, 'cover_url' => $this->results->examSummary($e)['cover_url']] : null,
                    'mode' => $a->mode,
                    'skills' => $a->mode === 'FULL_TEST' ? ['LISTENING', 'READING', 'WRITING', 'SPEAKING'] : [$a->skill],
                    'skill' => $a->skill,
                    'time_limit_minutes' => $a->time_limit_minutes,
                    'status' => $a->status,
                    'submitted_at' => Time::iso($a->submitted_at),
                    'band_overall' => $a->band_overall,
                ];
            }),
            'meta' => [
                'page' => $page, 'page_size' => self::PAGE_SIZE, 'total' => $total, 'total_pages' => (int) ceil($total / self::PAGE_SIZE),
                'summary' => ['total' => $count, 'avg_band' => $count ? (($avg = (clone $all)->avg('band_overall')) !== null ? round((float) $avg, 1) : null) : null, 'best_band' => ($best = (clone $all)->max('band_overall')) !== null ? (float) $best : null],
            ],
        ]);
    }

    /** Xóa bài khỏi lịch sử (chỉ bài đã nộp, của chính mình). Xóa mềm; dữ liệu bài làm bị xóa cứng sau 30 ngày. */
    public function destroy(Request $r, string $id): Response
    {
        $a = Attempt::query()->where('id', $id)->where('user_id', $this->user($r)['id'])->whereNotNull('submitted_at')->first() ?? throw ApiError::notFound();
        $a->update(['deleted_at' => Time::now()]);

        return response()->noContent();
    }
}
