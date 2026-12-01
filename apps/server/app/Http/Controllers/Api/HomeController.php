<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Attempt;
use App\Models\User;
use App\Services\Analytics\DashboardService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * SCR44 · Trang chủ đã đăng nhập (2024:397). Ghép từ các khối đã duyệt (docs/03): 3 thẻ số liệu như SCR33,
 * "Gợi ý luyện tập" và "Mục tiêu của bạn" như SCR24, thẻ đề như SCR21, thẻ khóa học như SCR35.
 * Gọi lại đúng các API của từng màn để dữ liệu và quy tắc hiển thị luôn khớp.
 */
class HomeController extends Controller
{
    private const EXAMS = 3;

    private const COURSES = 2;

    /** Gọi một API khác với cùng người dùng (giữ thuộc tính xác thực của yêu cầu gốc). */
    private static function sub(Request $r, array $query): Request
    {
        $s = Request::create('/', 'GET', $query);
        $s->attributes->replace($r->attributes->all());

        return $s;
    }

    public function show(Request $r, DashboardService $dash, ExamsController $exams, CoursesController $courses): JsonResponse
    {
        $uid = $this->user($r)['id'];
        $u = User::findOrFail($uid);

        // Thẻ số liệu: toàn bộ lịch sử bài đã nộp có điểm (giống SCR33).
        $all = Attempt::query()->where('user_id', $uid)->whereNotNull('submitted_at');
        $count = (clone $all)->whereNotNull('band_overall')->count();
        $avg = (clone $all)->whereNotNull('band_overall')->avg('band_overall');
        $best = (clone $all)->max('band_overall');

        // Đề thi gợi ý: đề đang làm dở trước, rồi đề mới nhất chưa làm, cuối cùng đề đã làm (để làm lại).
        $pick = collect();
        foreach (['IN_PROGRESS', 'NOT_STARTED', 'COMPLETED'] as $st) {
            if ($pick->count() >= self::EXAMS) {
                break;
            }
            $pick = $pick->concat($exams->index(self::sub($r, ['status' => $st, 'page_size' => self::EXAMS]))->getData(true)['data']);
        }
        $pick = $pick->take(self::EXAMS);

        return response()->json([
            'name' => $u->display_name ?: $u->full_name,
            'summary' => ['total' => $count, 'avg_band' => $avg !== null ? round((float) $avg, 1) : null, 'best_band' => $best !== null ? (float) $best : null],
            'submitted_count' => (clone $all)->count(),
            ...$dash->home($uid),
            'exams' => $pick->values(),
            'courses' => array_slice($courses->mine($r)->getData(true)['data'], 0, self::COURSES),
        ]);
    }
}
