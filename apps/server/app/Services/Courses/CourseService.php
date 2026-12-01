<?php

namespace App\Services\Courses;

use App\Http\Middleware\Authenticate;
use App\Models\Chapter;
use App\Models\Content;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Flashcard;
use App\Models\Lesson;
use App\Models\LessonProgress;
use App\Models\Video;
use App\Services\Content\ContentService;
use App\Services\StorageService;
use App\Support\ApiError;
use App\Support\Crypto;
use App\Support\Time;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Khóa học (docs/02 mục 7): soạn (SCR40, 40a–c), vòng đời duyệt, bản sửa của khóa đã xuất bản.
 * - Admin: thay đổi có hiệu lực khi bấm "Xuất bản"; sửa khóa đã xuất bản thì có hiệu lực ngay.
 * - Moderator: "Gửi duyệt" → chỉ Admin duyệt (X3). Contributor: "Gửi duyệt" → Mod/Admin duyệt.
 * - Contributor/Moderator sửa khóa đã xuất bản: tạo bản sửa (bản sao); bản đang hiển thị giữ nguyên tới khi bản sửa được duyệt.
 */
class CourseService
{
    public const LEVELS = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'];

    public function __construct(private StorageService $storage, private ContentService $contents) {}

    public static function isAdmin(array $a): bool
    {
        return $a['role'] === 'ADMIN';
    }

    public static function isMod(array $a): bool
    {
        return Authenticate::ROLE_RANK[$a['role']] >= Authenticate::ROLE_RANK['MODERATOR'];
    }

    /** Khóa học người này được quản lý: Contributor chỉ khóa của mình, Mod/Admin mọi khóa. */
    public function manageable(string $id, array $actor): Course
    {
        $c = Course::find($id);
        if (! $c || ($c->author_id !== $actor['id'] && ! self::isMod($actor))) {
            throw ApiError::notFound();
        }

        return $c;
    }

    /** Có được sửa nội dung khóa này lúc này không. */
    public function assertEditable(Course $c, array $actor): void
    {
        if (in_array($c->status, ['DRAFT', 'REJECTED'], true)) {
            return;
        }
        if ($c->status === 'PUBLISHED' && self::isAdmin($actor)) {
            return;
        }
        throw new ApiError(409, 'INVALID_STATE', $c->status === 'PENDING' ? 'Khóa học đang chờ duyệt. Hãy rút về nháp để sửa' : 'Khóa học đã xuất bản: hãy tạo bản sửa');
    }

    public function chapterOf(string $chapterId, array $actor): array
    {
        $ch = Chapter::find($chapterId) ?? throw ApiError::notFound();
        $c = $this->manageable($ch->course_id, $actor);
        $this->assertEditable($c, $actor);

        return [$c, $ch];
    }

    public function lessonOf(string $lessonId, array $actor): array
    {
        $l = Lesson::find($lessonId) ?? throw ApiError::notFound();
        [$c, $ch] = $this->chapterOf($l->chapter_id, $actor);

        return [$c, $ch, $l];
    }

    public function cover(?string $key): ?string
    {
        return $key ? $this->storage->signedUrl($key, StorageService::imageMime($key), 3600)['url'] : null;
    }

    /** Số bài và tổng thời lượng (phút) của khóa. */
    public static function stats(array $courseIds): array
    {
        $rows = DB::table('lessons')->join('chapters', 'chapters.id', '=', 'lessons.chapter_id')->whereIn('chapters.course_id', $courseIds)
            ->select('chapters.course_id', DB::raw('count(*) n'), DB::raw('sum(coalesce(lessons.duration_seconds, 0) + coalesce(lessons.reading_minutes, 0) * 60) secs'))->groupBy('chapters.course_id')->get()->keyBy('course_id');

        return collect($courseIds)->mapWithKeys(fn ($id) => [$id => ['lessons' => (int) ($rows[$id]->n ?? 0), 'minutes' => (int) round(($rows[$id]->secs ?? 0) / 60)]])->all();
    }

    // ───────────── Vòng đời ─────────────

    /** Contributor / Moderator gửi duyệt: tạo dòng tài liệu loại COURSE trong hàng chờ. */
    public function submit(Course $c, array $actor): Course
    {
        if (! in_array($c->status, ['DRAFT', 'REJECTED'], true)) {
            throw new ApiError(409, 'INVALID_STATE', 'Khóa học không ở trạng thái gửi duyệt được');
        }
        if (self::isAdmin($actor)) {
            return $this->publish($c, $actor);
        }
        $this->assertComplete($c);
        DB::transaction(function () use ($c, $actor) {
            $content = $c->content_id ? Content::find($c->content_id) : null;
            if (! $content) {
                $content = $this->contents->create($actor, ['type' => 'COURSE', 'title' => $c->title, 'skills' => $c->skills, 'description' => $c->short_description, 'course_id' => $c->id, 'copyright_confirmed' => true]);
                if ($c->revision_of) {
                    $orig = Course::find($c->revision_of);
                    $content->update(['revision_of' => $orig?->content_id]);
                }
                $c->update(['content_id' => $content->id]);
            } else {
                $content->update(['title' => $c->title, 'skills' => $c->skills, 'description' => $c->short_description]);
            }
            $this->contents->submit($content->fresh(), $actor, true);
            $c->update(['status' => 'PENDING', 'updated_at' => Time::now()]);
        });

        return $c->fresh();
    }

    public function withdraw(Course $c, array $actor): Course
    {
        if ($c->status !== 'PENDING') {
            throw new ApiError(409, 'INVALID_STATE', 'Chỉ rút được khóa học đang chờ duyệt');
        }
        if ($c->content_id && ($content = Content::find($c->content_id)) && $content->status === 'PENDING') {
            $this->contents->withdraw($content, $actor);
        }
        $c->update(['status' => 'DRAFT', 'updated_at' => Time::now()]);

        return $c;
    }

    /** Admin xuất bản trực tiếp; cũng dùng khi bản sửa được duyệt. */
    public function publish(Course $c, array $actor): Course
    {
        $this->assertComplete($c);
        if ($c->revision_of) {
            return $this->merge($c);
        }
        $c->update(['status' => 'PUBLISHED', 'published_at' => $c->published_at ?? Time::now(), 'updated_at' => Time::now()]);

        return $c;
    }

    private function assertComplete(Course $c): void
    {
        $missing = [];
        if (trim($c->title) === '') {
            $missing['title'] = 'Vui lòng nhập tiêu đề';
        }
        if (! $c->level) {
            $missing['level'] = 'Vui lòng chọn trình độ';
        }
        if (! $c->skills) {
            $missing['skills'] = 'Vui lòng chọn kỹ năng';
        }
        if (! self::stats([$c->id])[$c->id]['lessons']) {
            $missing['chapters'] = 'Khóa học cần ít nhất 1 bài học';
        }
        $pending = Lesson::query()->join('chapters', 'chapters.id', '=', 'lessons.chapter_id')->where('chapters.course_id', $c->id)->where('lessons.type', 'VIDEO')
            ->where(fn ($q) => $q->whereNull('lessons.video_id')->orWhereIn('lessons.video_id', Video::query()->where('status', '!=', 'READY')->select('id')))->exists();
        if ($pending) {
            $missing['videos'] = 'Có bài video chưa tải lên hoặc chưa chuyển mã xong';
        }
        if ($missing) {
            throw ApiError::validation($missing);
        }
    }

    /** Tạo bản sửa (bản sao toàn bộ chương, bài, thẻ). */
    public function revise(Course $orig, array $actor): Course
    {
        if ($orig->status !== 'PUBLISHED' || $orig->revision_of) {
            throw new ApiError(409, 'INVALID_STATE', 'Chỉ tạo bản sửa cho khóa học đã xuất bản');
        }
        if ($open = Course::query()->where('revision_of', $orig->id)->whereIn('status', ['DRAFT', 'PENDING', 'REJECTED'])->first()) {
            return $open;
        }

        return DB::transaction(function () use ($orig, $actor) {
            $now = Time::now();
            $r = $orig->replicate(['content_id', 'enroll_count', 'rating_sum', 'rating_count', 'published_at']);
            $r->fill(['id' => Crypto::newId(), 'author_id' => $orig->author_id, 'status' => 'DRAFT', 'revision_of' => $orig->id, 'created_at' => $now, 'updated_at' => $now])->save();
            foreach (Chapter::query()->where('course_id', $orig->id)->orderBy('order')->get() as $ch) {
                $nch = Chapter::create(['id' => Crypto::newId(), 'course_id' => $r->id, 'order' => $ch->order, 'title' => $ch->title]);
                foreach (Lesson::query()->where('chapter_id', $ch->id)->orderBy('order')->get() as $l) {
                    $nl = $l->replicate();
                    $nl->fill(['id' => Crypto::newId(), 'chapter_id' => $nch->id, 'source_lesson_id' => $l->source_lesson_id ?? $l->id])->save();
                    foreach (Flashcard::query()->where('lesson_id', $l->id)->get() as $f) {
                        $nf = $f->replicate();
                        $nf->fill(['id' => Crypto::newId(), 'lesson_id' => $nl->id])->save();
                    }
                }
            }

            return $r;
        });
    }

    /**
     * Gộp bản sửa đã duyệt vào khóa gốc: nội dung gốc được thay bằng bản sửa. Tiến độ học của học viên
     * được giữ cho những bài có trong cả hai bản (theo source_lesson_id).
     */
    public function merge(Course $r, ?string $contentId = null): Course
    {
        $orig = Course::findOrFail($r->revision_of);
        DB::transaction(function () use ($r, $orig, $contentId) {
            if ($contentId && ! $orig->content_id) {
                // Khóa gốc do Admin xuất bản trực tiếp (chưa có dòng tài liệu): nhận dòng tài liệu của bản sửa.
                $orig->content_id = $contentId;
                Content::query()->where('id', $contentId)->update(['course_id' => $orig->id]);
            } elseif ($r->content_id && $r->content_id !== $orig->content_id) {
                Content::query()->where('id', $r->content_id)->update(['course_id' => null]);
            }
            $orig->update(['title' => $r->title, 'short_description' => $r->short_description, 'description' => $r->description, 'learn_points' => $r->learn_points,
                'level' => $r->level, 'skills' => $r->skills, 'cover_key' => $r->cover_key, 'updated_at' => Time::now()]);
            $oldLessons = Lesson::query()->join('chapters', 'chapters.id', '=', 'lessons.chapter_id')->where('chapters.course_id', $orig->id)->pluck('lessons.id');
            // Chuyển tiến độ học từ bài cũ sang bài tương ứng của bản sửa.
            foreach (Lesson::query()->join('chapters', 'chapters.id', '=', 'lessons.chapter_id')->where('chapters.course_id', $r->id)->whereNotNull('lessons.source_lesson_id')->get(['lessons.id', 'lessons.source_lesson_id']) as $l) {
                LessonProgress::query()->where('lesson_id', $l->source_lesson_id)->update(['lesson_id' => $l->id]);
                DB::table('flashcard_reviews')->whereIn('card_id', Flashcard::query()->where('lesson_id', $l->source_lesson_id)->select('id'))->delete();
            }
            Chapter::query()->where('course_id', $orig->id)->delete();
            Chapter::query()->where('course_id', $r->id)->update(['course_id' => $orig->id]);
            Lesson::query()->whereIn('id', $oldLessons)->delete();
            $r->delete();
        });

        return $orig->fresh();
    }

    /** Xóa: chưa ai đăng ký → xóa hẳn; đã có học viên → ARCHIVED (ẩn khỏi danh mục, học viên vẫn xem được). */
    public function delete(Course $c, array $actor): string
    {
        $hasStudents = Enrollment::query()->where('course_id', $c->id)->exists();
        if ($hasStudents) {
            $c->update(['status' => 'ARCHIVED', 'updated_at' => Time::now()]);
            if ($c->content_id && ($content = Content::find($c->content_id)) && $content->status === 'APPROVED') {
                $content->update(['status' => 'REMOVED', 'removed_reason' => 'Xóa khóa học']);
            }

            return 'ARCHIVED';
        }
        if ($c->content_id) {
            Content::query()->where('id', $c->content_id)->delete();
        }
        $c->delete();

        return 'DELETED';
    }

    // ───────────── Hiển thị ─────────────

    public function card(Course $c, array $stats, array $users = []): array
    {
        $a = $users[$c->author_id] ?? null;

        return [
            'id' => $c->id, 'title' => $c->title, 'short_description' => $c->short_description, 'cover_url' => $this->cover($c->cover_key), 'level' => $c->level, 'skills' => $c->skills,
            'status' => $c->status, 'revision_of' => $c->revision_of, 'lesson_count' => $stats['lessons'] ?? 0, 'duration_minutes' => $stats['minutes'] ?? 0,
            'rating_avg' => $c->rating_count ? round($c->rating_sum / $c->rating_count, 1) : null, 'rating_count' => $c->rating_count, 'enroll_count' => $c->enroll_count,
            'author' => $a ? ['id' => $a->id, 'name' => $a->display_name ?? $a->full_name, 'role' => $a->role] : null,
            'published_at' => Time::iso($c->published_at), 'updated_at' => Time::iso($c->updated_at),
        ];
    }

    /** Cây chương → bài (cho trình soạn và cho tab Nội dung). @return Collection<int, Chapter> */
    public static function tree(string $courseId): Collection
    {
        $chapters = Chapter::query()->where('course_id', $courseId)->orderBy('order')->get();
        $lessons = Lesson::query()->whereIn('chapter_id', $chapters->pluck('id'))->orderBy('order')->get()->groupBy('chapter_id');
        foreach ($chapters as $ch) {
            $ch->setRelation('lessons', $lessons->get($ch->id, collect()));
        }

        return $chapters;
    }

    /** Số thẻ của các bài flashcard, số câu của bài tập (hiển thị "20 thẻ", "10 câu"). */
    public static function lessonMeta(Lesson $l, array $cardCounts, array $videos): array
    {
        $v = $l->video_id ? ($videos[$l->video_id] ?? null) : null;

        return [
            'id' => $l->id, 'order' => $l->order, 'title' => $l->title, 'type' => $l->type, 'duration_seconds' => $l->duration_seconds, 'reading_minutes' => $l->reading_minutes,
            'card_count' => $l->type === 'FLASHCARD_SET' ? ($cardCounts[$l->id] ?? 0) : null,
            'question_count' => $l->type === 'EXERCISE' ? count($l->exercise['questions'] ?? []) + count($l->exercise['library_ids'] ?? []) : null,
            'video' => $v ? ['id' => $v->id, 'status' => $v->status, 'progress' => $v->progress, 'name' => $v->original_name, 'size' => $v->size, 'duration_seconds' => $v->duration_seconds] : null,
        ];
    }
}
