<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Course;
use App\Models\Exam;
use App\Models\Post;
use App\Models\User;
use App\Services\Courses\CourseService;
use App\Services\RateLimitService;
use App\Services\Social\SocialService;
use App\Support\Input;
use App\Support\Time;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * DD11 · Tìm kiếm chung (2040:437, vòng 3 Q9): một ô tìm cho đề thi, khóa học, bài đăng diễn đàn và người dùng.
 * Mỗi nhóm tối đa 3 kết quả; áp đúng quy tắc hiển thị của màn tương ứng (chỉ nội dung đã xuất bản;
 * người dùng: tìm như SCR-17, email phải trùng khớp hoàn toàn, không trả email).
 */
class SearchController extends Controller
{
    private const LIMIT = 3;

    public function __construct(private SocialService $social, private RateLimitService $rl) {}

    private static function like(string $s): string
    {
        return '%'.addcslashes($s, '%_\\').'%';
    }

    public function search(Request $r, ExamsController $exams): JsonResponse
    {
        $me = $this->user($r)['id'];
        $d = Input::validate($r->query(), ['q' => 'required|string|min:2|max:100'], ['q.min' => 'Nhập ít nhất 2 ký tự']);
        $this->rl->consume("search:$me", 60, 60);
        $s = trim($d['q']);
        $now = Time::db();

        $examRows = Exam::query()->where('status', 'PUBLISHED')->where('published_at', '<=', $now)->where('title', 'like', self::like($s))
            ->orderByDesc('published_at')->limit(self::LIMIT)->get();
        $skills = $exams->skills($examRows->pluck('id')->all());
        $examOut = $examRows->map(fn ($e) => [
            'id' => $e->id, 'title' => $e->title, 'rating_avg' => $e->rating_count ? round($e->rating_sum / $e->rating_count, 1) : null,
            'skills' => collect($skills[$e->id] ?? [])->map(fn ($k) => ['skill' => $k['skill'], 'parts' => count($k['parts']), 'questions' => $k['questions']])->values(),
        ]);

        $courseRows = Course::query()->where('status', 'PUBLISHED')->whereNull('revision_of')->where('published_at', '<=', $now)
            ->where(fn ($w) => $w->where('title', 'like', self::like($s))->orWhere('short_description', 'like', self::like($s)))
            ->orderByDesc('enroll_count')->limit(self::LIMIT)->get();
        $lessons = CourseService::stats($courseRows->pluck('id')->all());
        $courseOut = $courseRows->map(fn ($c) => ['id' => $c->id, 'title' => $c->title, 'lesson_count' => $lessons[$c->id]['lessons'],
            'rating_avg' => $c->rating_count ? round($c->rating_sum / $c->rating_count, 1) : null]);

        $postOut = Post::query()->where('status', 'PUBLISHED')->where('publish_at', '<=', $now)
            ->where(fn ($w) => $w->where('title', 'like', self::like($s))->orWhere('body_markdown', 'like', self::like($s)))
            ->orderByDesc('publish_at')->limit(self::LIMIT)->get()
            ->map(fn ($p) => ['id' => $p->id, 'title' => $p->title, 'category' => $p->category, 'comment_count' => $p->comment_count]);

        $users = User::query()->where('id', '!=', $me)->where('status', 'ACTIVE')
            ->where(fn ($w) => $w->where('full_name', 'like', self::like($s))->orWhere('display_name', 'like', self::like($s))->orWhere('email', mb_strtolower($s))->orWhere('user_code', $s))
            ->orderBy('full_name')->limit(self::LIMIT)->get(['id', 'full_name', 'display_name', 'avatar_key']);
        $rel = $this->social->relations($me, $users->pluck('id')->all());
        $friends = $users->filter(fn ($u) => $rel[$u->id]['relation'] === 'FRIENDS')->pluck('id')->all();
        $streak = $friends ? $this->social->streaks($friends) : [];
        // Streak chỉ hiện với bạn bè (vòng 25 ý 7).
        $userOut = $users->map(fn ($u) => $this->social->card($u) + ['relation' => $rel[$u->id]['relation'], 'streak_days' => $streak[$u->id] ?? null])->values();

        return response()->json(['EXAM' => $examOut, 'COURSE' => $courseOut, 'POST' => $postOut, 'USER' => $userOut]);
    }
}
