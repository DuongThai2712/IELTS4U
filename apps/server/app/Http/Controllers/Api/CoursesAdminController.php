<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Chapter;
use App\Models\Content;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Flashcard;
use App\Models\Lesson;
use App\Models\Upload;
use App\Models\Video;
use App\Services\Content\ContentService;
use App\Services\Content\StructuredContent;
use App\Services\Courses\CourseService;
use App\Services\Courses\VideoService;
use App\Services\UploadsService;
use App\Support\ApiError;
use App\Support\Crypto;
use App\Support\Input;
use App\Support\Time;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

/**
 * Soạn và quản lý khóa học (SCR45 danh sách, SCR40/40a–c trình soạn, MD14 xóa).
 * Contributor: khóa của mình. Moderator/Admin: mọi khóa.
 */
class CoursesAdminController extends Controller
{
    private const COURSE_RULES = [
        'title' => 'sometimes|required|string|max:120',
        'short_description' => 'nullable|string|max:300',
        'description' => 'nullable|string|max:20000',
        'learn_points' => 'sometimes|array|max:12',
        'learn_points.*' => 'string|max:200',
        'level' => 'nullable|in:BEGINNER,INTERMEDIATE,ADVANCED',
        'skills' => 'sometimes|array|max:4',
        'skills.*' => 'in:LISTENING,READING,WRITING,SPEAKING',
        'cover_upload_id' => 'nullable|string|max:26',
    ];

    private const LESSON_RULES = [
        'title' => 'sometimes|required|string|max:200',
        'description' => 'nullable|string|max:2000',
        'body_markdown' => 'nullable|string|max:100000',
        'reading_minutes' => 'nullable|integer|min:1|max:600',
        'video_id' => 'nullable|string|max:26',
        'subtitle_upload_id' => 'nullable|string|max:26',
        'attachment_upload_ids' => 'sometimes|array|max:10',
        'attachment_upload_ids.*' => 'string|max:26',
        'exercise' => 'nullable|array',
        'exercise.library_ids' => 'nullable|array|max:50',
        'exercise.library_ids.*' => 'string|max:26',
        'exercise.questions' => 'nullable|array|max:100',
        'exercise.questions.*.type' => 'required|in:MCQ_SINGLE,MCQ_MULTI,TFNG,YNNG,SHORT_ANSWER,SENTENCE_COMPLETION',
        'exercise.questions.*.prompt' => 'required|string|max:3000',
        'exercise.questions.*.options' => 'nullable|array|max:10',
        'exercise.questions.*.options.*' => 'string|max:500',
        'exercise.questions.*.answer_key' => 'required|array',
        'exercise.questions.*.answer_key.accept' => 'nullable|array|max:10',
        'exercise.questions.*.answer_key.accept.*' => 'string|max:200',
        'exercise.questions.*.answer_key.choice' => 'nullable|string|max:200',
        'exercise.questions.*.answer_key.choices' => 'nullable|array|max:10',
        'exercise.questions.*.answer_key.choices.*' => 'string|max:200',
        'exercise.questions.*.word_limit' => 'nullable|integer|min:1|max:10',
        'exercise.questions.*.explanation' => 'nullable|string|max:3000',
    ];

    public function __construct(private CourseService $svc, private VideoService $videos, private UploadsService $uploads) {}

    // ───────────── Danh sách (SCR45) ─────────────

    public function index(Request $r): JsonResponse
    {
        $d = Input::validate($r->query(), ['q' => 'nullable|string|max:100', 'status' => 'nullable|in:ALL,DRAFT,PENDING,PUBLISHED,REJECTED,ARCHIVED',
            'level' => 'nullable|in:BEGINNER,INTERMEDIATE,ADVANCED', 'skill' => 'nullable|in:LISTENING,READING,WRITING,SPEAKING', 'sort' => 'nullable|in:updated,newest,students,rating,title']);
        $actor = $this->user($r);
        $page = Input::int($r->query('page'), 1, 1, 100000);
        $size = Input::int($r->query('page_size'), 9, 1, 50);
        $base = Course::query()->when(! CourseService::isMod($actor), fn ($q) => $q->where('author_id', $actor['id']));
        $counts = (clone $base)->select('status', DB::raw('count(*) n'))->groupBy('status')->pluck('n', 'status');
        $q = (clone $base)
            ->when(($d['status'] ?? 'ALL') !== 'ALL', fn ($b) => $b->where('status', $d['status']))
            ->when($d['level'] ?? null, fn ($b, $l) => $b->where('level', $l))
            ->when($d['skill'] ?? null, fn ($b, $k) => $b->whereJsonContains('skills', $k))
            ->when(trim($d['q'] ?? ''), fn ($b, $s) => $b->where('title', 'like', '%'.addcslashes($s, '%_\\').'%'));
        $q = match ($d['sort'] ?? 'updated') {
            'newest' => $q->orderByDesc('created_at'), 'students' => $q->orderByDesc('enroll_count'),
            'rating' => $q->orderByRaw('rating_sum / greatest(rating_count, 1) desc'), 'title' => $q->orderBy('title'), default => $q->orderByDesc('updated_at'),
        };
        $total = (clone $q)->count();
        $rows = $q->orderBy('id')->forPage($page, $size)->get();
        $stats = CourseService::stats($rows->pluck('id')->all());
        $users = ContentService::users($rows->pluck('author_id'));
        $pub = (clone $base)->where('status', 'PUBLISHED')->whereNull('revision_of');
        $ratings = (clone $pub)->selectRaw('sum(rating_sum) s, sum(rating_count) n')->first();

        return response()->json([
            'data' => $rows->map(fn ($c) => $this->svc->card($c, $stats[$c->id], $users)),
            'meta' => ['page' => $page, 'page_size' => $size, 'total' => $total, 'total_pages' => (int) ceil($total / $size),
                'counts' => collect(['DRAFT', 'PENDING', 'PUBLISHED', 'REJECTED', 'ARCHIVED'])->mapWithKeys(fn ($s) => [$s => (int) ($counts[$s] ?? 0)])->put('ALL', (int) $counts->sum()),
                'kpis' => [
                    'courses' => (int) $counts->sum(), 'published' => (int) ($counts['PUBLISHED'] ?? 0),
                    'students' => (int) (clone $pub)->sum('enroll_count'),
                    'rating_avg' => ($ratings->n ?? 0) ? round($ratings->s / $ratings->n, 1) : null,
                ]],
        ]);
    }

    // ───────────── Khóa học ─────────────

    private function coverKey(array $actor, array $d): ?string
    {
        return ($d['cover_upload_id'] ?? null) ? $this->uploads->own($actor['id'], $d['cover_upload_id'], 'COVER')->storage_key : null;
    }

    public function store(Request $r): JsonResponse
    {
        $d = Input::validate($r->all(), ['title' => 'required|string|max:120'] + self::COURSE_RULES, ['title.required' => 'Vui lòng nhập tiêu đề']);
        $actor = $this->user($r);
        $now = Time::now();
        $c = Course::create(['id' => Crypto::newId(), 'author_id' => $actor['id'], 'title' => trim($d['title']), 'short_description' => $d['short_description'] ?? null,
            'description' => $d['description'] ?? null, 'learn_points' => array_values(array_filter(array_map('trim', $d['learn_points'] ?? []))), 'level' => $d['level'] ?? null,
            'skills' => array_values(array_unique($d['skills'] ?? [])), 'cover_key' => $this->coverKey($actor, $d), 'status' => 'DRAFT', 'created_at' => $now, 'updated_at' => $now]);

        return response()->json($this->detail($c), 201);
    }

    public function show(Request $r, string $id): JsonResponse
    {
        return response()->json($this->detail($this->svc->manageable($id, $this->user($r))));
    }

    public function update(Request $r, string $id): JsonResponse
    {
        $d = Input::validate($r->all(), self::COURSE_RULES);
        $actor = $this->user($r);
        $c = $this->svc->manageable($id, $actor);
        $this->svc->assertEditable($c, $actor);
        $f = array_intersect_key($d, array_flip(['title', 'short_description', 'description', 'level']));
        if (isset($d['learn_points'])) {
            $f['learn_points'] = array_values(array_filter(array_map('trim', $d['learn_points'])));
        }
        if (isset($d['skills'])) {
            $f['skills'] = array_values(array_unique($d['skills']));
        }
        if (array_key_exists('cover_upload_id', $d)) {
            $f['cover_key'] = $this->coverKey($actor, $d);
        }
        $c->update($f + ['updated_at' => Time::now()]);

        return response()->json($this->detail($c));
    }

    /** MD14: chưa có học viên → xóa hẳn; có học viên → lưu trữ. */
    public function destroy(Request $r, string $id): JsonResponse
    {
        $actor = $this->user($r);
        $c = $this->svc->manageable($id, $actor);
        if ($c->status === 'PENDING') {
            throw new ApiError(409, 'INVALID_STATE', 'Hãy rút khóa học về nháp trước khi xóa');
        }
        if ($c->status === 'PUBLISHED' && ! CourseService::isMod($actor)) {
            throw new ApiError(403, 'FORBIDDEN', 'Liên hệ Moderator để gỡ khóa học đã xuất bản');
        }

        return response()->json(['result' => $this->svc->delete($c, $actor)]);
    }

    public function submit(Request $r, string $id): JsonResponse
    {
        $actor = $this->user($r);

        return response()->json($this->detail($this->svc->submit($this->svc->manageable($id, $actor), $actor)));
    }

    public function withdraw(Request $r, string $id): JsonResponse
    {
        $actor = $this->user($r);

        return response()->json($this->detail($this->svc->withdraw($this->svc->manageable($id, $actor), $actor)));
    }

    /** Admin: "Xuất bản" (khóa nháp, hoặc bản sửa → gộp vào khóa gốc). */
    public function publish(Request $r, string $id): JsonResponse
    {
        $actor = $this->user($r);
        $c = $this->svc->manageable($id, $actor);
        if (! in_array($c->status, ['DRAFT', 'REJECTED', 'PENDING'], true)) {
            throw new ApiError(409, 'INVALID_STATE', 'Khóa học không ở trạng thái xuất bản được');
        }
        if ($c->status === 'PENDING' && $c->content_id && ($content = Content::find($c->content_id))) {
            // Đang chờ duyệt: Admin xuất bản = duyệt dòng tài liệu tương ứng.
            app(ContentService::class)->approve($content, $actor, null, null);

            return response()->json($this->detail(Course::find($c->revision_of ?? $c->id) ?? $c));
        }

        return response()->json($this->detail($this->svc->publish($c, $actor)));
    }

    public function revise(Request $r, string $id): JsonResponse
    {
        $actor = $this->user($r);

        return response()->json($this->detail($this->svc->revise($this->svc->manageable($id, $actor), $actor)), 201);
    }

    // ───────────── Chương & bài ─────────────

    public function addChapter(Request $r, string $id): JsonResponse
    {
        $d = Input::validate($r->all(), ['title' => 'required|string|max:200'], ['title.required' => 'Vui lòng nhập tên chương']);
        $actor = $this->user($r);
        $c = $this->svc->manageable($id, $actor);
        $this->svc->assertEditable($c, $actor);
        if (Chapter::query()->where('course_id', $c->id)->count() >= 50) {
            throw ApiError::validation(['title' => 'Tối đa 50 chương']);
        }
        $order = (int) Chapter::query()->where('course_id', $c->id)->max('order') + 1;
        $ch = Chapter::create(['id' => Crypto::newId(), 'course_id' => $c->id, 'order' => $order, 'title' => trim($d['title'])]);
        $this->touch($c);

        return response()->json(['id' => $ch->id, 'order' => $ch->order, 'title' => $ch->title, 'lessons' => []], 201);
    }

    public function updateChapter(Request $r, string $chapterId): JsonResponse
    {
        $d = Input::validate($r->all(), ['title' => 'required|string|max:200']);
        [$c, $ch] = $this->svc->chapterOf($chapterId, $this->user($r));
        $ch->update(['title' => trim($d['title'])]);
        $this->touch($c);

        return response()->json(['id' => $ch->id, 'order' => $ch->order, 'title' => $ch->title]);
    }

    public function deleteChapter(Request $r, string $chapterId): Response
    {
        [$c, $ch] = $this->svc->chapterOf($chapterId, $this->user($r));
        $this->guardLearners($c);
        $ch->delete();
        $this->touch($c);

        return response()->noContent();
    }

    /** Kéo thả sắp xếp: { chapters: [{ id, lessons: [id…] }] } — bài có thể chuyển sang chương khác. */
    public function order(Request $r, string $id): JsonResponse
    {
        $d = Input::validate($r->all(), ['chapters' => 'required|array|max:50', 'chapters.*.id' => 'required|string|distinct', 'chapters.*.lessons' => 'present|array|max:200', 'chapters.*.lessons.*' => 'string']);
        $actor = $this->user($r);
        $c = $this->svc->manageable($id, $actor);
        $this->svc->assertEditable($c, $actor);
        $chapters = Chapter::query()->where('course_id', $c->id)->pluck('id')->sort()->values()->all();
        $lessons = Lesson::query()->whereIn('chapter_id', $chapters)->pluck('id')->sort()->values()->all();
        $gotCh = collect($d['chapters'])->pluck('id')->sort()->values()->all();
        $gotL = collect($d['chapters'])->pluck('lessons')->flatten()->sort()->values()->all();
        if ($gotCh !== $chapters || $gotL !== $lessons) {
            throw new ApiError(409, 'ORDER_MISMATCH', 'Danh sách đã thay đổi. Vui lòng tải lại');
        }
        DB::transaction(function () use ($d) {
            foreach ($d['chapters'] as $i => $ch) {
                Chapter::query()->where('id', $ch['id'])->update(['order' => $i + 1]);
                foreach ($ch['lessons'] as $j => $lid) {
                    Lesson::query()->where('id', $lid)->update(['chapter_id' => $ch['id'], 'order' => $j + 1]);
                }
            }
        });
        $this->touch($c);

        return response()->json($this->detail($c->fresh()));
    }

    public function addLesson(Request $r, string $chapterId): JsonResponse
    {
        $d = Input::validate($r->all(), ['type' => 'required|in:VIDEO,READING,EXERCISE,FLASHCARD_SET', 'title' => 'required|string|max:200'] + self::LESSON_RULES, ['title.required' => 'Vui lòng nhập tiêu đề bài học']);
        $actor = $this->user($r);
        [$c, $ch] = $this->svc->chapterOf($chapterId, $actor);
        if (Lesson::query()->where('chapter_id', $ch->id)->count() >= 200) {
            throw ApiError::validation(['title' => 'Tối đa 200 bài mỗi chương']);
        }
        $l = new Lesson(['id' => Crypto::newId(), 'chapter_id' => $ch->id, 'order' => (int) Lesson::query()->where('chapter_id', $ch->id)->max('order') + 1,
            'type' => $d['type'], 'title' => trim($d['title']), 'attachment_upload_ids' => [], 'updated_at' => Time::now()]);
        $this->fillLesson($l, $d, $actor, $c);
        $l->save();
        $this->touch($c);

        return response()->json($this->lessonDetail($l), 201);
    }

    public function showLesson(Request $r, string $lessonId): JsonResponse
    {
        $l = Lesson::find($lessonId) ?? throw ApiError::notFound();
        $ch = Chapter::findOrFail($l->chapter_id);
        $this->svc->manageable($ch->course_id, $this->user($r));

        return response()->json($this->lessonDetail($l));
    }

    public function updateLesson(Request $r, string $lessonId): JsonResponse
    {
        $d = Input::validate($r->all(), ['type' => 'sometimes|in:VIDEO,READING,EXERCISE,FLASHCARD_SET'] + self::LESSON_RULES);
        $actor = $this->user($r);
        [$c, , $l] = $this->svc->lessonOf($lessonId, $actor);
        $this->fillLesson($l, $d, $actor, $c);
        $l->updated_at = Time::now();
        $l->save();
        $this->touch($c);

        return response()->json($this->lessonDetail($l));
    }

    public function deleteLesson(Request $r, string $lessonId): Response
    {
        [$c, , $l] = $this->svc->lessonOf($lessonId, $this->user($r));
        $this->guardLearners($c);
        $l->delete();
        $this->touch($c);

        return response()->noContent();
    }

    /** Khóa đã xuất bản (Admin sửa trực tiếp) mà đã có học viên: không xóa bài/chương để không mất tiến độ. */
    private function guardLearners(Course $c): void
    {
        if ($c->status === 'PUBLISHED' && Enrollment::query()->where('course_id', $c->id)->exists()) {
            throw new ApiError(409, 'HAS_LEARNERS', 'Khóa học đã có học viên: hãy tạo bản sửa để thay đổi cấu trúc');
        }
    }

    private function fillLesson(Lesson $l, array $d, array $actor, Course $c): void
    {
        // SCR40 "Loại bài học": đổi loại thì bỏ dữ liệu riêng của loại cũ.
        if (isset($d['type']) && $l->exists && $d['type'] !== $l->type) {
            $l->type = $d['type'];
            $l->video_id = null;
            $l->duration_seconds = null;
            $l->subtitle_upload_id = null;
            $l->body_markdown = null;
            $l->body_html = null;
            $l->reading_minutes = null;
            $l->exercise = null;
            Flashcard::query()->where('lesson_id', $l->id)->delete();
        }
        foreach (['title', 'description', 'reading_minutes'] as $k) {
            if (array_key_exists($k, $d)) {
                $l->$k = is_string($d[$k]) ? trim($d[$k]) : $d[$k];
            }
        }
        if ($l->type === 'READING' && array_key_exists('body_markdown', $d)) {
            $l->body_markdown = $d['body_markdown'];
            $l->body_html = ContentService::markdown($d['body_markdown']);
            if (! array_key_exists('reading_minutes', $d)) {
                // Ước lượng 200 từ/phút.
                $l->reading_minutes = max(1, (int) ceil(str_word_count(strip_tags((string) $d['body_markdown'])) / 200));
            }
        }
        if ($l->type === 'VIDEO' && array_key_exists('video_id', $d)) {
            if ($d['video_id']) {
                $v = Video::find($d['video_id']);
                if (! $v || ($v->owner_id !== $actor['id'] && ! CourseService::isMod($actor))) {
                    throw ApiError::validation(['video_id' => 'Video không hợp lệ']);
                }
                $l->video_id = $v->id;
                $l->duration_seconds = $v->duration_seconds;
            } else {
                $l->video_id = null;
                $l->duration_seconds = null;
            }
        }
        if ($l->type === 'VIDEO' && array_key_exists('subtitle_upload_id', $d)) {
            $l->subtitle_upload_id = $d['subtitle_upload_id'] ? $this->uploads->own($actor['id'], $d['subtitle_upload_id'], 'SUBTITLE')->id : null;
        }
        if (array_key_exists('attachment_upload_ids', $d)) {
            $keep = $l->attachment_upload_ids ?? [];
            $ids = [];
            foreach (array_unique($d['attachment_upload_ids']) as $id) {
                // Tệp đã gắn trước đó (có thể do người khác tải lên) được giữ; tệp mới phải của chính người sửa.
                $ids[] = in_array($id, $keep, true) ? $id : $this->uploads->own($actor['id'], $id, 'LESSON_FILE')->id;
            }
            $l->attachment_upload_ids = $ids;
        }
        if ($l->type === 'EXERCISE' && array_key_exists('exercise', $d)) {
            $ex = $d['exercise'] ?? [];
            $lib = array_values(array_unique($ex['library_ids'] ?? []));
            if ($lib) {
                if (! CourseService::isMod($actor)) {
                    throw ApiError::validation(['exercise.library_ids' => 'Chỉ Moderator/Admin được chèn câu hỏi từ thư viện']);
                }
                $ok = Content::query()->whereIn('id', $lib)->whereIn('type', ['QUESTION', 'SAMPLE_ANSWER'])->where('status', 'APPROVED')->count();
                if ($ok !== count($lib)) {
                    throw ApiError::validation(['exercise.library_ids' => 'Có câu hỏi thư viện không hợp lệ hoặc đã bị gỡ']);
                }
            }
            $qs = array_values(array_map(fn ($q) => array_intersect_key($q, array_flip(['type', 'prompt', 'options', 'answer_key', 'word_limit', 'explanation'])) + ['id' => $q['id'] ?? Crypto::newId()], $ex['questions'] ?? []));
            foreach ($qs as $i => $q) {
                $k = $q['answer_key'];
                if (empty($k['accept']) && ($k['choice'] ?? '') === '' && empty($k['choices'])) {
                    throw ApiError::validation(["exercise.questions.$i.answer_key" => 'Vui lòng nhập đáp án']);
                }
            }
            $l->exercise = ['questions' => $qs, 'library_ids' => $lib];
        }
    }

    private function touch(Course $c): void
    {
        $c->update(['updated_at' => Time::now()]);
    }

    // ───────────── Flashcard ─────────────

    private function flashLesson(Request $r, string $lessonId): array
    {
        $x = $this->svc->lessonOf($lessonId, $this->user($r));
        if ($x[2]->type !== 'FLASHCARD_SET') {
            throw new ApiError(409, 'INVALID_STATE', 'Bài này không phải bộ flashcard');
        }

        return $x;
    }

    /** Thay toàn bộ danh sách thẻ (lưu trình soạn 40c). Thẻ giữ id để không mất lịch ôn của học viên. */
    public function putCards(Request $r, string $lessonId): JsonResponse
    {
        $d = Input::validate($r->all(), ['cards' => 'present|array|max:500', 'cards.*.id' => 'nullable|string|max:26', 'cards.*.front' => 'required|string|max:500',
            'cards.*.back' => 'required|string|max:2000', 'cards.*.example' => 'nullable|string|max:2000', 'cards.*.audio_upload_id' => 'nullable|string|max:26',
            'cards.*.phonetic' => 'nullable|string|max:120', 'cards.*.synonyms' => 'nullable|array|max:8', 'cards.*.synonyms.*' => 'string|max:60'],
            ['cards.*.front.required' => 'Vui lòng nhập mặt trước', 'cards.*.back.required' => 'Vui lòng nhập mặt sau']);
        $actor = $this->user($r);
        [$c, , $l] = $this->flashLesson($r, $lessonId);
        $existing = Flashcard::query()->where('lesson_id', $l->id)->get()->keyBy('id');
        DB::transaction(function () use ($d, $l, $existing, $actor) {
            $keep = [];
            foreach ($d['cards'] as $i => $card) {
                $audio = $card['audio_upload_id'] ?? null;
                $old = isset($card['id']) ? $existing->get($card['id']) : null;
                if ($audio && (! $old || $old->audio_upload_id !== $audio)) {
                    $audio = $this->uploads->own($actor['id'], $audio, 'FLASHCARD_AUDIO')->id;
                }
                $f = ['order' => $i + 1, 'front' => trim($card['front']), 'phonetic' => isset($card['phonetic']) ? trim($card['phonetic']) : null, 'back' => trim($card['back']),
                    'example' => isset($card['example']) ? trim($card['example']) : null, 'synonyms' => array_values(array_filter(array_map('trim', $card['synonyms'] ?? []))), 'audio_upload_id' => $audio];
                if ($old) {
                    $old->update($f);
                    $keep[] = $old->id;
                } else {
                    $keep[] = Flashcard::create($f + ['id' => Crypto::newId(), 'lesson_id' => $l->id])->id;
                }
            }
            Flashcard::query()->where('lesson_id', $l->id)->whereNotIn('id', $keep ?: [''])->delete();
        });
        $this->touch($c);

        return response()->json(['cards' => $this->cards($l->id)]);
    }

    /**
     * Nhập CSV (UTF-8): mỗi dòng "mặt trước,mặt sau[,ví dụ[,phiên âm[,từ đồng nghĩa ngăn bởi ;]]]"; dòng đầu là tiêu đề thì bỏ qua.
     * Trả danh sách thẻ đọc được để người soạn xem lại trước khi lưu (không ghi vào CSDL).
     */
    public function importCards(Request $r, string $lessonId): JsonResponse
    {
        $this->flashLesson($r, $lessonId);
        $file = $r->file('file');
        $text = $file ? (string) file_get_contents($file->getRealPath()) : (string) $r->input('csv', '');
        if ($text === '' || strlen($text) > 1048576) {
            throw ApiError::validation(['file' => 'Tệp CSV trống hoặc lớn hơn 1 MB']);
        }
        $text = preg_replace('/^\xEF\xBB\xBF/', '', $text);
        if (! mb_check_encoding($text, 'UTF-8')) {
            throw ApiError::validation(['file' => 'Tệp CSV phải dùng mã hóa UTF-8']);
        }
        $cards = [];
        $errors = [];
        $fh = fopen('php://memory', 'r+');
        fwrite($fh, $text);
        rewind($fh);
        $line = 0;
        while (($row = fgetcsv($fh, 0, ',', '"', '')) !== false) {
            $line++;
            if ($row === [null] || count(array_filter($row, fn ($x) => trim((string) $x) !== '')) === 0) {
                continue;
            }
            if ($line === 1 && preg_match('/^(front|mặt trước|term|từ)/iu', trim((string) $row[0]))) {
                continue;
            }
            [$front, $back, $ex, $ph, $syn] = array_pad(array_map(fn ($x) => trim((string) $x), $row), 5, '');
            if ($front === '' || $back === '' || mb_strlen($front) > 500 || mb_strlen($back) > 2000) {
                $errors[] = ['line' => $line, 'message' => 'Thiếu mặt trước/mặt sau hoặc quá dài'];

                continue;
            }
            $cards[] = ['front' => $front, 'back' => $back, 'example' => $ex !== '' ? mb_substr($ex, 0, 2000) : null, 'phonetic' => $ph !== '' ? mb_substr($ph, 0, 120) : null,
                'synonyms' => array_slice(array_values(array_filter(array_map(fn ($x) => mb_substr(trim($x), 0, 60), preg_split('/[;|]/', $syn)))), 0, 8)];
            if (count($cards) > 500) {
                throw ApiError::validation(['file' => 'Tối đa 500 thẻ']);
            }
        }
        fclose($fh);

        return response()->json(['cards' => $cards, 'errors' => $errors]);
    }

    private function cards(string $lessonId): array
    {
        return Flashcard::query()->where('lesson_id', $lessonId)->orderBy('order')->get()
            ->map(fn ($f) => ['id' => $f->id, 'order' => $f->order, 'front' => $f->front, 'phonetic' => $f->phonetic, 'back' => $f->back, 'example' => $f->example, 'synonyms' => $f->synonyms ?? [], 'audio_upload_id' => $f->audio_upload_id])->all();
    }

    // ───────────── Video (tải theo phần, HLS) ─────────────

    public function createVideo(Request $r): JsonResponse
    {
        $d = Input::validate($r->all(), ['size' => 'required|integer|min:1', 'name' => 'nullable|string|max:255']);
        $v = $this->videos->create($this->user($r)['id'], (int) $d['size'], $d['name'] ?? null);

        return response()->json($this->videoRow($v) + ['chunk_bytes' => VideoService::CHUNK_BYTES], 201);
    }

    private function ownVideo(Request $r, string $id): Video
    {
        $actor = $this->user($r);
        $v = Video::find($id);
        if (! $v || ($v->owner_id !== $actor['id'] && ! CourseService::isMod($actor))) {
            throw ApiError::notFound();
        }

        return $v;
    }

    /** PUT /mod/videos/{id}/chunk?offset=N — thân là dữ liệu nhị phân. */
    public function chunk(Request $r, string $id): JsonResponse
    {
        $v = $this->ownVideo($r, $id);
        $offset = Input::int($r->query('offset'), -1, 0, PHP_INT_MAX);

        return response()->json($this->videoRow($this->videos->chunk($v, $offset, $r->getContent())));
    }

    public function showVideo(Request $r, string $id): JsonResponse
    {
        return response()->json($this->videoRow($this->ownVideo($r, $id)));
    }

    public function deleteVideo(Request $r, string $id): Response
    {
        $v = $this->ownVideo($r, $id);
        if (Lesson::query()->where('video_id', $v->id)->exists()) {
            throw new ApiError(409, 'IN_USE', 'Video đang được dùng trong bài học');
        }
        $this->videos->delete($v);

        return response()->noContent();
    }

    private function videoRow(Video $v): array
    {
        return ['id' => $v->id, 'status' => $v->status, 'progress' => $v->progress, 'size' => $v->size, 'received' => $v->received, 'name' => $v->original_name,
            'duration_seconds' => $v->duration_seconds, 'error' => $v->status === 'FAILED' ? 'Không chuyển mã được video. Hãy thử tệp MP4 (H.264) khác' : null];
    }

    // ───────────── Hiển thị ─────────────

    private function detail(Course $c): array
    {
        $tree = CourseService::tree($c->id);
        $lessonIds = $tree->flatMap(fn ($ch) => $ch->lessons->pluck('id'))->all();
        $cardCounts = Flashcard::query()->whereIn('lesson_id', $lessonIds)->select('lesson_id', DB::raw('count(*) n'))->groupBy('lesson_id')->pluck('n', 'lesson_id')->all();
        $videos = Video::query()->whereIn('id', $tree->flatMap(fn ($ch) => $ch->lessons->pluck('video_id'))->filter())->get()->keyBy('id')->all();
        $stats = CourseService::stats([$c->id])[$c->id];
        $users = ContentService::users([$c->author_id]);
        $content = $c->content_id ? Content::find($c->content_id) : null;
        $revision = $c->revision_of ? null : Course::query()->where('revision_of', $c->id)->whereIn('status', ['DRAFT', 'PENDING', 'REJECTED'])->value('id');

        return $this->svc->card($c, $stats, $users) + [
            'description' => $c->description, 'learn_points' => $c->learn_points ?? [],
            'editable' => in_array($c->status, ['DRAFT', 'REJECTED'], true) || $c->status === 'PUBLISHED',
            'open_revision_id' => $revision,
            'review' => $content && $content->status === 'REJECTED' || $c->status === 'REJECTED'
                ? ['reason_code' => $content?->reject_reason_code, 'comment' => $content?->reject_comment, 'at' => Time::iso($content?->reviewed_at)] : null,
            'chapters' => $tree->map(fn ($ch) => ['id' => $ch->id, 'order' => $ch->order, 'title' => $ch->title,
                'lessons' => $ch->lessons->map(fn ($l) => CourseService::lessonMeta($l, $cardCounts, $videos))->values()])->values(),
        ];
    }

    private function lessonDetail(Lesson $l): array
    {
        $v = $l->video_id ? Video::find($l->video_id) : null;
        $files = Upload::query()->whereIn('id', array_filter(array_merge($l->attachment_upload_ids ?? [], [$l->subtitle_upload_id])))->get()->keyBy('id');
        $lib = $l->exercise['library_ids'] ?? [];

        return CourseService::lessonMeta($l, $l->type === 'FLASHCARD_SET' ? [$l->id => Flashcard::query()->where('lesson_id', $l->id)->count()] : [], $v ? [$v->id => $v] : []) + [
            'chapter_id' => $l->chapter_id, 'description' => $l->description, 'body_markdown' => $l->body_markdown,
            'subtitle' => $l->subtitle_upload_id && isset($files[$l->subtitle_upload_id]) ? ['id' => $l->subtitle_upload_id, 'name' => $files[$l->subtitle_upload_id]->original_name] : null,
            'attachments' => collect($l->attachment_upload_ids ?? [])->filter(fn ($id) => isset($files[$id]))->map(fn ($id) => ['id' => $id, 'name' => $files[$id]->original_name, 'size' => $files[$id]->size, 'mime' => $files[$id]->mime])->values(),
            'exercise' => $l->type === 'EXERCISE' ? [
                'questions' => $l->exercise['questions'] ?? [],
                'library' => Content::query()->whereIn('id', $lib)->get(['id', 'title', 'type', 'status', 'skills'])->map(fn ($x) => ['id' => $x->id, 'title' => $x->title, 'type' => $x->type, 'status' => $x->status, 'skills' => $x->skills])->values(),
            ] : null,
            'cards' => $l->type === 'FLASHCARD_SET' ? $this->cards($l->id) : null,
        ];
    }
}
