<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Chapter;
use App\Models\Content;
use App\Models\Course;
use App\Models\CourseReview;
use App\Models\Enrollment;
use App\Models\Flashcard;
use App\Models\FlashcardReview;
use App\Models\Lesson;
use App\Models\LessonProgress;
use App\Models\Upload;
use App\Models\Video;
use App\Services\Content\ContentService;
use App\Services\Courses\CourseService;
use App\Services\Courses\Srs;
use App\Services\Social\SocialService;
use App\Services\Courses\VideoService;
use App\Services\Exams\Scoring;
use App\Services\StorageService;
use App\Support\ApiError;
use App\Support\Input;
use App\Support\Time;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Khóa học phía người học (SCR35 danh mục, SCR36 chi tiết, SCR37 học bài, SCR43 flashcard).
 * Chỉ khóa đã xuất bản (và đến giờ xuất bản) hiện trong danh mục; khóa đã lưu trữ chỉ học viên cũ còn vào được.
 */
class CoursesController extends Controller
{
    public function __construct(private CourseService $svc, private StorageService $storage) {}

    private static function catalog()
    {
        return Course::query()->where('status', 'PUBLISHED')->whereNull('revision_of')->where('published_at', '<=', Time::db());
    }

    private function enrollment(string $uid, string $courseId): ?Enrollment
    {
        return Enrollment::query()->where(['user_id' => $uid, 'course_id' => $courseId])->first();
    }

    /** Khóa người học xem được: đang xuất bản, hoặc đã lưu trữ nhưng người này đã đăng ký. */
    private function visible(string $id, string $uid): Course
    {
        $c = Course::find($id);
        // Khóa đã gỡ (MD14) không còn hiển thị, kể cả với học viên cũ.
        $ok = $c && ! $c->revision_of && $c->status === 'PUBLISHED' && $c->published_at && ! $c->published_at->isFuture();

        return $ok ? $c : throw ApiError::notFound();
    }

    /** % hoàn thành theo khóa. */
    private static function progress(string $uid, array $courseIds): array
    {
        $rows = DB::table('lessons')->join('chapters', 'chapters.id', '=', 'lessons.chapter_id')
            ->leftJoin('lesson_progress', fn ($j) => $j->on('lesson_progress.lesson_id', '=', 'lessons.id')->where('lesson_progress.user_id', '=', $uid)->whereNotNull('lesson_progress.completed_at'))
            ->whereIn('chapters.course_id', $courseIds)->select('chapters.course_id', DB::raw('count(*) total'), DB::raw('count(lesson_progress.lesson_id) done'))
            ->groupBy('chapters.course_id')->get()->keyBy('course_id');

        return collect($courseIds)->mapWithKeys(fn ($id) => [$id => ['done' => (int) ($rows[$id]->done ?? 0), 'total' => (int) ($rows[$id]->total ?? 0),
            'percent' => ($rows[$id]->total ?? 0) ? (int) floor($rows[$id]->done * 100 / $rows[$id]->total) : 0]])->all();
    }

    // ───────────── Danh mục ─────────────

    public function index(Request $r): JsonResponse
    {
        $d = Input::validate($r->query(), ['q' => 'nullable|string|max:100', 'skill' => 'nullable|in:LISTENING,READING,WRITING,SPEAKING',
            'level' => 'nullable|in:BEGINNER,INTERMEDIATE,ADVANCED', 'sort' => 'nullable|in:popular,newest,rating']);
        $uid = $this->user($r)['id'];
        $page = Input::int($r->query('page'), 1, 1, 100000);
        $size = Input::int($r->query('page_size'), 9, 1, 50);
        $q = self::catalog()
            ->when($d['skill'] ?? null, fn ($b, $s) => $b->whereJsonContains('skills', $s))
            ->when($d['level'] ?? null, fn ($b, $l) => $b->where('level', $l))
            ->when(trim($d['q'] ?? ''), fn ($b, $s) => $b->where(fn ($w) => $w->where('title', 'like', '%'.addcslashes($s, '%_\\').'%')->orWhere('short_description', 'like', '%'.addcslashes($s, '%_\\').'%')));
        $q = match ($d['sort'] ?? 'popular') {
            'newest' => $q->orderByDesc('published_at'), 'rating' => $q->orderByRaw('rating_sum / greatest(rating_count, 1) desc'), default => $q->orderByDesc('enroll_count'),
        };
        $total = (clone $q)->count();
        $rows = $q->orderBy('id')->forPage($page, $size)->get();

        return response()->json(['data' => $this->cards($rows, $uid), 'meta' => ['page' => $page, 'page_size' => $size, 'total' => $total, 'total_pages' => (int) ceil($total / $size)]]);
    }

    /** Khóa học đã đăng ký ("Khóa học của tôi"). */
    public function mine(Request $r): JsonResponse
    {
        $uid = $this->user($r)['id'];
        $en = Enrollment::query()->where('user_id', $uid)->orderByDesc(DB::raw('coalesce(last_lesson_at, created_at)'))->get();
        $rows = Course::query()->whereIn('id', $en->pluck('course_id'))->where('status', 'PUBLISHED')->get()->keyBy('id');

        return response()->json(['data' => $this->cards($en->map(fn ($e) => $rows[$e->course_id] ?? null)->filter()->values(), $uid)]);
    }

    private function cards($rows, string $uid): array
    {
        $ids = $rows->pluck('id')->all();
        $stats = CourseService::stats($ids);
        $users = ContentService::users($rows->pluck('author_id'));
        $enrolled = Enrollment::query()->where('user_id', $uid)->whereIn('course_id', $ids)->get()->keyBy('course_id');
        $prog = self::progress($uid, $enrolled->keys()->all());

        return $rows->map(fn ($c) => $this->svc->card($c, $stats[$c->id], $users) + [
            'enrolled' => isset($enrolled[$c->id]), 'progress' => $prog[$c->id] ?? null, 'last_lesson_id' => $enrolled[$c->id]->last_lesson_id ?? null,
        ])->values()->all();
    }

    // ───────────── Chi tiết (SCR36) ─────────────

    public function show(Request $r, string $id): JsonResponse
    {
        $uid = $this->user($r)['id'];
        $c = $this->visible($id, $uid);
        $en = $this->enrollment($uid, $c->id);
        $tree = CourseService::tree($c->id);
        $lessonIds = $tree->flatMap(fn ($ch) => $ch->lessons->pluck('id'))->all();
        $cardCounts = Flashcard::query()->whereIn('lesson_id', $lessonIds)->select('lesson_id', DB::raw('count(*) n'))->groupBy('lesson_id')->pluck('n', 'lesson_id')->all();
        $done = $en ? LessonProgress::query()->where('user_id', $uid)->whereIn('lesson_id', $lessonIds)->whereNotNull('completed_at')->pluck('lesson_id')->flip()->all() : [];
        $stats = CourseService::stats([$c->id])[$c->id];
        $a = ContentService::users([$c->author_id]);
        $authorCourses = self::catalog()->where('author_id', $c->author_id)->count();

        return response()->json($this->svc->card($c, $stats, $a) + [
            'description_html' => ContentService::markdown($c->description), 'learn_points' => $c->learn_points ?? [],
            'enrolled' => (bool) $en, 'progress' => $en ? self::progress($uid, [$c->id])[$c->id] : null, 'last_lesson_id' => $en?->last_lesson_id,
            'author_course_count' => $authorCourses,
            'my_review' => ($mr = CourseReview::query()->where(['course_id' => $c->id, 'user_id' => $uid])->first()) ? ['stars' => $mr->stars, 'comment' => $mr->comment] : null,
            'chapters' => $tree->map(fn ($ch) => ['id' => $ch->id, 'order' => $ch->order, 'title' => $ch->title,
                'lessons' => $ch->lessons->map(fn ($l) => array_intersect_key(CourseService::lessonMeta($l, $cardCounts, []), array_flip(['id', 'order', 'title', 'type', 'duration_seconds', 'reading_minutes', 'card_count', 'question_count']))
                    + ['completed' => isset($done[$l->id])])->values()])->values(),
        ]);
    }

    public function enroll(Request $r, string $id): JsonResponse
    {
        $uid = $this->user($r)['id'];
        $c = $this->visible($id, $uid);
        if ($c->status !== 'PUBLISHED') {
            throw new ApiError(409, 'INVALID_STATE', 'Khóa học không còn nhận học viên');
        }
        try {
            DB::transaction(function () use ($uid, $c) {
                Enrollment::query()->insert(['user_id' => $uid, 'course_id' => $c->id, 'created_at' => Time::db()]);
                Course::query()->where('id', $c->id)->increment('enroll_count');
            });
        } catch (UniqueConstraintViolationException) {
            // Đã đăng ký rồi: coi như thành công.
        }
        $first = CourseService::tree($c->id)->flatMap(fn ($ch) => $ch->lessons)->first();

        return response()->json(['enrolled' => true, 'first_lesson_id' => $first?->id]);
    }

    // ───────────── Học bài (SCR37) ─────────────

    /** @return array{0:Course,1:Lesson} */
    private function lessonFor(Request $r, string $courseId, string $lessonId): array
    {
        $uid = $this->user($r)['id'];
        $c = $this->visible($courseId, $uid);
        if (! $this->enrollment($uid, $c->id)) {
            throw new ApiError(403, 'NOT_ENROLLED', 'Bạn cần đăng ký khóa học để xem bài này');
        }
        $l = Lesson::find($lessonId);
        if (! $l || ! Chapter::query()->where(['id' => $l->chapter_id, 'course_id' => $c->id])->exists()) {
            throw ApiError::notFound();
        }

        return [$c, $l];
    }

    public function lesson(Request $r, string $courseId, string $lessonId): JsonResponse
    {
        [$c, $l] = $this->lessonFor($r, $courseId, $lessonId);
        $uid = $this->user($r)['id'];
        Enrollment::query()->where(['user_id' => $uid, 'course_id' => $c->id])->update(['last_lesson_id' => $l->id, 'last_lesson_at' => Time::db()]);
        $p = LessonProgress::query()->where(['user_id' => $uid, 'lesson_id' => $l->id])->first();
        $files = Upload::query()->whereIn('id', array_filter(array_merge($l->attachment_upload_ids ?? [], [$l->subtitle_upload_id])))->get()->keyBy('id');
        $url = fn ($id) => isset($files[$id]) ? $this->storage->signedUrl($files[$id]->storage_key, $files[$id]->mime, 3600)['url'] : null;
        // Bài trước / bài sau theo thứ tự chương → bài.
        $flat = CourseService::tree($c->id)->flatMap(fn ($ch) => $ch->lessons)->pluck('id')->values();
        $i = $flat->search($l->id);
        $out = [
            'id' => $l->id, 'course_id' => $c->id, 'course_title' => $c->title, 'chapter_id' => $l->chapter_id, 'title' => $l->title, 'type' => $l->type, 'description' => $l->description,
            'completed' => (bool) $p?->completed_at, 'position_seconds' => $p?->position_seconds,
            'prev_id' => $i > 0 ? $flat[$i - 1] : null, 'next_id' => $flat[$i + 1] ?? null,
            'attachments' => collect($l->attachment_upload_ids ?? [])->filter(fn ($id) => isset($files[$id]))->map(fn ($id) => ['id' => $id, 'name' => $files[$id]->original_name, 'size' => $files[$id]->size, 'url' => $url($id)])->values(),
        ];
        switch ($l->type) {
            case 'VIDEO':
                $v = $l->video_id ? Video::find($l->video_id) : null;
                $out['video'] = $v && $v->status === 'READY' ? ['hls_url' => VideoService::playlistUrl($v->id, $uid), 'duration_seconds' => $v->duration_seconds] : null;
                $out['subtitle_url'] = $l->subtitle_upload_id ? $url($l->subtitle_upload_id) : null;
                break;
            case 'READING':
                $out['body_html'] = $l->body_html;
                $out['reading_minutes'] = $l->reading_minutes;
                break;
            case 'EXERCISE':
                $out['questions'] = array_map(fn ($q) => array_diff_key($q, array_flip(['answer_key', 'explanation'])), $this->exerciseQuestions($l));
                break;
            case 'FLASHCARD_SET':
                $cards = Flashcard::query()->where('lesson_id', $l->id)->orderBy('order')->get();
                $rev = FlashcardReview::query()->where('user_id', $uid)->whereIn('card_id', $cards->pluck('id'))->get()->keyBy('card_id');
                $audio = Upload::query()->whereIn('id', $cards->pluck('audio_upload_id')->filter())->get()->keyBy('id');
                $out['cards'] = $cards->map(function ($f) use ($rev, $audio) {
                    $x = $rev[$f->id] ?? null;

                    return ['id' => $f->id, 'front' => $f->front, 'phonetic' => $f->phonetic, 'back' => $f->back, 'example' => $f->example, 'synonyms' => $f->synonyms ?? [],
                        'audio_url' => isset($audio[$f->audio_upload_id]) ? $this->storage->signedUrl($audio[$f->audio_upload_id]->storage_key, $audio[$f->audio_upload_id]->mime, 3600)['url'] : null,
                        'due_at' => Time::iso($x?->due_at), 'repetitions' => $x?->repetitions ?? 0, 'state' => self::cardState((bool) $x),
                        'next' => Srs::preview($x?->ease ?? 2.5, $x?->interval_days ?? 0, $x?->repetitions ?? 0)];
                })->values();
                break;
        }

        return response()->json($out);
    }

    /**
     * Câu hỏi của bài tập: câu soạn trực tiếp + câu từ thư viện (tài liệu QUESTION đã duyệt; tài liệu bị gỡ thì không hiện).
     * Mỗi câu: { id, type, prompt, options, instructions?, answer_key, word_limit, explanation }.
     */
    private function exerciseQuestions(Lesson $l): array
    {
        $out = array_map(fn ($q) => $q + ['source' => 'LESSON'], $l->exercise['questions'] ?? []);
        $lib = $l->exercise['library_ids'] ?? [];
        $contents = Content::query()->whereIn('id', $lib)->where('status', 'APPROVED')->get()->keyBy('id');
        foreach ($lib as $cid) {
            $c = $contents[$cid] ?? null;
            if (! $c) {
                continue;
            }
            if ($c->type === 'SAMPLE_ANSWER') {
                $out[] = ['id' => "$cid", 'type' => 'SAMPLE_ANSWER', 'prompt' => $c->title, 'body_html' => ContentService::markdown($c->body), 'source' => 'LIBRARY'];

                continue;
            }
            foreach ($c->structured_content['sections'] ?? [] as $s) {
                foreach ($s['parts'] ?? [] as $p) {
                    foreach ($p['groups'] ?? [] as $g) {
                        foreach ($g['questions'] ?? [] as $q) {
                            $out[] = ['id' => "$cid:{$q['number']}", 'type' => $g['type'], 'instructions' => $g['instructions'] ?? null, 'prompt' => $q['prompt'] ?? '',
                                'options' => $q['options'] ?? $g['options'] ?? null, 'answer_key' => $q['answer_key'] ?? null, 'word_limit' => $q['word_limit'] ?? null, 'source' => 'LIBRARY'];
                        }
                    }
                }
            }
        }

        return $out;
    }

    /** Nộp bài tập: chấm từng câu, trả đáp án và giải thích; lần đầu nộp thì đánh dấu hoàn thành + tăng "lượt dùng" của câu hỏi thư viện. */
    public function check(Request $r, string $courseId, string $lessonId): JsonResponse
    {
        [, $l] = $this->lessonFor($r, $courseId, $lessonId);
        if ($l->type !== 'EXERCISE') {
            throw new ApiError(409, 'INVALID_STATE', 'Bài này không phải bài tập');
        }
        $d = Input::validate($r->all(), ['answers' => 'present|array|max:500']);
        $uid = $this->user($r)['id'];
        $results = [];
        $correct = 0;
        $graded = 0;
        foreach ($this->exerciseQuestions($l) as $q) {
            if ($q['type'] === 'SAMPLE_ANSWER') {
                continue;
            }
            $graded++;
            $val = $d['answers'][$q['id']] ?? null;
            $ok = Scoring::isCorrect($q['type'], $q['answer_key'], is_array($val) || is_string($val) ? $val : null, $q['word_limit'] ?? null);
            $correct += $ok ? 1 : 0;
            $results[] = ['id' => $q['id'], 'correct' => $ok, 'answer_key' => $q['answer_key'], 'explanation' => $q['explanation'] ?? null];
        }
        $first = $this->complete($uid, $l->id);
        if ($first && ($lib = $l->exercise['library_ids'] ?? [])) {
            Content::query()->whereIn('id', $lib)->increment('usage_count');
        }

        return response()->json(['correct' => $correct, 'total' => $graded, 'results' => $results]);
    }

    /** Đánh dấu hoàn thành; true nếu là lần đầu. */
    private function complete(string $uid, string $lessonId): bool
    {
        SocialService::learned($uid); // streak (Module 6)
        $now = Time::db();
        $n = LessonProgress::query()->where(['user_id' => $uid, 'lesson_id' => $lessonId])->whereNull('completed_at')->update(['completed_at' => $now, 'updated_at' => $now]);
        if ($n) {
            return true;
        }
        try {
            LessonProgress::query()->insert(['user_id' => $uid, 'lesson_id' => $lessonId, 'completed_at' => $now, 'updated_at' => $now]);

            return true;
        } catch (UniqueConstraintViolationException) {
            return false;
        }
    }

    /** Lưu vị trí xem video / đánh dấu hoàn thành ("Đánh dấu hoàn thành", tự động khi xem ≥ 90%). */
    public function progressLesson(Request $r, string $courseId, string $lessonId): JsonResponse
    {
        [, $l] = $this->lessonFor($r, $courseId, $lessonId);
        $d = Input::validate($r->all(), ['position_seconds' => 'nullable|integer|min:0|max:86400', 'completed' => 'nullable|boolean']);
        $uid = $this->user($r)['id'];
        $now = Time::db();
        $completed = (bool) ($d['completed'] ?? false);
        if ($l->type === 'VIDEO' && isset($d['position_seconds']) && $l->duration_seconds && $d['position_seconds'] >= 0.9 * $l->duration_seconds) {
            $completed = true;
        }
        if ($completed) {
            $this->complete($uid, $l->id);
        }
        if (isset($d['position_seconds'])) {
            LessonProgress::query()->upsert([['user_id' => $uid, 'lesson_id' => $l->id, 'position_seconds' => $d['position_seconds'], 'updated_at' => $now]], ['user_id', 'lesson_id'], ['position_seconds', 'updated_at']);
        }
        $p = LessonProgress::query()->where(['user_id' => $uid, 'lesson_id' => $l->id])->first();

        return response()->json(['completed' => (bool) $p?->completed_at, 'position_seconds' => $p?->position_seconds]);
    }

    // ───────────── Flashcard: ôn tập SM-2 ─────────────

    /** Chấm 1 thẻ: AGAIN / HARD / GOOD / EASY (Học lại / Khó / Tốt / Dễ — xem App\\Services\\Courses\\Srs). */
    public function review(Request $r, string $cardId): JsonResponse
    {
        $d = Input::validate($r->all(), ['rating' => 'required|in:'.implode(',', Srs::RATINGS)]);
        $uid = $this->user($r)['id'];
        $card = Flashcard::find($cardId) ?? throw ApiError::notFound();
        $ch = Chapter::query()->join('lessons', 'lessons.chapter_id', '=', 'chapters.id')->where('lessons.id', $card->lesson_id)->value('chapters.course_id');
        if (! $ch || ! $this->enrollment($uid, $ch)) {
            throw new ApiError(403, 'NOT_ENROLLED', 'Bạn cần đăng ký khóa học để ôn thẻ này');
        }
        $s = FlashcardReview::query()->where(['user_id' => $uid, 'card_id' => $card->id])->first();
        $n = Srs::next($s?->ease ?? 2.5, $s?->interval_days ?? 0, $s?->repetitions ?? 0, $d['rating']);
        $now = Time::now();
        $due = $now->addMinutes($n['due_minutes']);
        SocialService::learned($uid); // ôn flashcard tính là một ngày học (streak)
        FlashcardReview::query()->upsert([['user_id' => $uid, 'card_id' => $card->id, 'ease' => $n['ease'], 'interval_days' => $n['interval_days'], 'repetitions' => $n['repetitions'], 'due_at' => Time::db($due), 'reviewed_at' => Time::db($now)]],
            ['user_id', 'card_id'], ['ease', 'interval_days', 'repetitions', 'due_at', 'reviewed_at']);
        $lessonCards = Flashcard::query()->where('lesson_id', $card->lesson_id)->pluck('id');
        $reviewed = FlashcardReview::query()->where('user_id', $uid)->whereIn('card_id', $lessonCards)->count();
        if ($reviewed === $lessonCards->count()) {
            $this->complete($uid, $card->lesson_id);
        }

        return response()->json(['card_id' => $card->id, 'interval_days' => $n['interval_days'], 'repetitions' => $n['repetitions'], 'due_at' => Time::iso($due),
            'state' => self::cardState(true), 'next' => Srs::preview($n['ease'], $n['interval_days'], $n['repetitions'])]);
    }

    /** NEW (chưa ôn) · LEARNING (đã ôn ít nhất một lần). Chủ dự án bỏ mức "Đã thuộc" (vòng 23). */
    private static function cardState(bool $seen): string
    {
        return $seen ? 'LEARNING' : 'NEW';
    }

    /** Thẻ đến hạn ôn của tôi (mọi khóa đang học). */
    public function due(Request $r): JsonResponse
    {
        $uid = $this->user($r)['id'];
        $rows = FlashcardReview::query()->where('user_id', $uid)->where('due_at', '<=', Time::db())
            ->join('flashcards', 'flashcards.id', '=', 'flashcard_reviews.card_id')->join('lessons', 'lessons.id', '=', 'flashcards.lesson_id')
            ->join('chapters', 'chapters.id', '=', 'lessons.chapter_id')->join('enrollments', fn ($j) => $j->on('enrollments.course_id', '=', 'chapters.course_id')->where('enrollments.user_id', '=', $uid))
            ->select('lessons.id as lesson_id', 'lessons.title', 'chapters.course_id', DB::raw('count(*) n'))->groupBy('lessons.id', 'lessons.title', 'chapters.course_id')->get();

        return response()->json(['total' => (int) $rows->sum('n'), 'lessons' => $rows->map(fn ($x) => ['lesson_id' => $x->lesson_id, 'course_id' => $x->course_id, 'title' => $x->title, 'due' => (int) $x->n])->values()]);
    }

    // ───────────── Đánh giá khóa học ─────────────

    public function reviews(Request $r, string $id): JsonResponse
    {
        $uid = $this->user($r)['id'];
        $c = $this->visible($id, $uid);
        $d = Input::validate($r->query(), ['sort' => 'nullable|in:featured,newest', 'stars' => 'nullable|integer|min:1|max:5']);
        $page = Input::int($r->query('page'), 1, 1, 100000);
        $size = Input::int($r->query('page_size'), 5, 1, 50);
        $q = CourseReview::query()->where('course_id', $c->id)->when($d['stars'] ?? null, fn ($b, $s) => $b->where('stars', $s));
        $q = ($d['sort'] ?? 'featured') === 'featured' ? $q->orderByDesc('featured')->orderByDesc('created_at') : $q->orderByDesc('created_at');
        $total = (clone $q)->count();
        $rows = $q->orderBy('user_id')->forPage($page, $size)->get();
        $users = ContentService::users($rows->pluck('user_id'));
        $dist = CourseReview::query()->where('course_id', $c->id)->select('stars', DB::raw('count(*) n'))->groupBy('stars')->pluck('n', 'stars');

        return response()->json([
            'data' => $rows->map(fn ($x) => ['user' => isset($users[$x->user_id]) ? ['id' => $x->user_id, 'name' => $users[$x->user_id]->display_name ?? $users[$x->user_id]->full_name] : null,
                'stars' => $x->stars, 'comment' => $x->comment, 'featured' => $x->featured, 'created_at' => Time::iso($x->created_at)]),
            'meta' => ['page' => $page, 'page_size' => $size, 'total' => $total, 'total_pages' => (int) ceil($total / $size),
                'average' => $c->rating_count ? round($c->rating_sum / $c->rating_count, 1) : null, 'count' => $c->rating_count,
                'distribution' => collect([5, 4, 3, 2, 1])->mapWithKeys(fn ($s) => [$s => (int) ($dist[$s] ?? 0)])],
        ]);
    }

    /** Học viên đã đăng ký mới được đánh giá; mỗi người một đánh giá (sửa được). */
    public function putReview(Request $r, string $id): JsonResponse
    {
        $uid = $this->user($r)['id'];
        $c = $this->visible($id, $uid);
        if (! $this->enrollment($uid, $c->id)) {
            throw new ApiError(403, 'NOT_ENROLLED', 'Bạn cần đăng ký khóa học để đánh giá');
        }
        $d = Input::validate($r->all(), ['stars' => 'required|integer|min:1|max:5', 'comment' => 'nullable|string|max:2000'], ['stars.required' => 'Vui lòng chọn số sao']);
        DB::transaction(function () use ($c, $uid, $d) {
            $old = CourseReview::query()->where(['course_id' => $c->id, 'user_id' => $uid])->lockForUpdate()->first();
            $now = Time::db();
            if ($old) {
                CourseReview::query()->where(['course_id' => $c->id, 'user_id' => $uid])->update(['stars' => $d['stars'], 'comment' => isset($d['comment']) ? trim($d['comment']) : null, 'updated_at' => $now]);
                Course::query()->where('id', $c->id)->update(['rating_sum' => DB::raw('rating_sum + '.((int) $d['stars'] - $old->stars))]);
            } else {
                CourseReview::query()->insert(['course_id' => $c->id, 'user_id' => $uid, 'stars' => $d['stars'], 'comment' => isset($d['comment']) ? trim($d['comment']) : null, 'created_at' => $now, 'updated_at' => $now]);
                Course::query()->where('id', $c->id)->update(['rating_sum' => DB::raw('rating_sum + '.(int) $d['stars']), 'rating_count' => DB::raw('rating_count + 1')]);
            }
        });

        return response()->json(['stars' => (int) $d['stars'], 'comment' => $d['comment'] ?? null]);
    }

    /** Moderator: ghim / bỏ ghim đánh giá nổi bật. */
    public function featureReview(Request $r, string $id, string $userId): JsonResponse
    {
        $d = Input::validate($r->all(), ['featured' => 'required|boolean']);
        $n = CourseReview::query()->where(['course_id' => $id, 'user_id' => $userId])->update(['featured' => (bool) $d['featured']]);
        $n ?: throw ApiError::notFound();

        return response()->json(['featured' => (bool) $d['featured']]);
    }

    /** Tệp HLS (URL ký, không cần đăng nhập: thẻ <video>/hls.js không gửi được Authorization). */
    public function hls(Request $r, VideoService $videos, string $id, string $file)
    {
        [$buf, $type] = $videos->serve($id, $file, (string) $r->query('u'), (int) $r->query('exp'), (string) $r->query('sig'));

        return response($buf, 200, ['Content-Type' => $type, 'Cache-Control' => 'private, max-age=300']);
    }
}
