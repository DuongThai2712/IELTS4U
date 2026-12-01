<?php

namespace App\Services\Content;

use App\Http\Middleware\Authenticate;
use App\Models\Content;
use App\Models\ContentEvent;
use App\Models\Course;
use App\Models\Exam;
use App\Models\Post;
use App\Models\User;
use App\Services\SecurityEventsService;
use App\Services\Social\NotificationService;
use App\Services\UploadsService;
use App\Support\ApiError;
use App\Support\Crypto;
use App\Support\Time;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Vòng đời tài liệu đóng góp (docs/02 mục 6.1–6.4):
 * DRAFT ─submit→ PENDING ─approve→ APPROVED ─remove→ REMOVED; PENDING ─withdraw→ DRAFT; PENDING ─reject→ REJECTED ─edit/submit→ PENDING.
 * Sửa nội dung đã duyệt = tạo bản sửa (revision) ở DRAFT; bản đang hiển thị giữ nguyên tới khi revision được duyệt.
 * Phạm vi duyệt (X3): Moderator duyệt nội dung của Contributor; Admin duyệt nội dung của Contributor và Moderator;
 * nội dung Admin gửi được xuất bản ngay.
 */
class ContentService
{
    public const TYPES = ['EXAM', 'QUESTION', 'SAMPLE_ANSWER', 'POST', 'COURSE'];

    public const REASONS = ['WRONG_ANSWER', 'COPYRIGHT', 'INAPPROPRIATE', 'LOW_QUALITY', 'DUPLICATE', 'OTHER'];

    public const REASON_LABELS = ['WRONG_ANSWER' => 'Sai đáp án', 'COPYRIGHT' => 'Vi phạm bản quyền', 'INAPPROPRIATE' => 'Nội dung không phù hợp', 'LOW_QUALITY' => 'Chất lượng chưa đạt', 'DUPLICATE' => 'Trùng lặp', 'OTHER' => 'Khác'];

    public function __construct(private UploadsService $uploads, private ExamPublisher $exams) {}

    public static function markdown(?string $md): string
    {
        // Lọc HTML: mọi thẻ HTML gõ tay bị escape, liên kết javascript:/data: bị bỏ (chống XSS, mục 6.6).
        return (string) Str::markdown((string) $md, ['html_input' => 'escape', 'allow_unsafe_links' => false]);
    }

    public function event(Content $c, ?string $actorId, string $action, ?array $details = null): void
    {
        ContentEvent::create(['id' => Crypto::newId(), 'content_id' => $c->id, 'actor_id' => $actorId, 'action' => $action, 'details' => $details, 'created_at' => Time::now()]);
        // Nhật ký hoạt động (Module 5): các quyết định kiểm duyệt.
        $audit = ['APPROVED' => 'CONTENT_APPROVE', 'REJECTED' => 'CONTENT_REJECT', 'REMOVED' => 'CONTENT_REMOVE', 'RESTORED' => 'CONTENT_RESTORE', 'ESCALATED' => 'CONTENT_ESCALATE'][$action] ?? null;
        // NT-04 / NT-05: báo cho người đóng góp (không báo khi tự duyệt nội dung của mình).
        if (in_array($action, ['APPROVED', 'REJECTED'], true) && $actorId && $c->author_id !== $actorId) {
            $t = '"'.NotificationService::quote($c->title, 60).'"';
            $action === 'APPROVED'
                ? NotificationService::notify($c->author_id, 'CONTENT_APPROVED', "Nội dung $t của bạn đã được duyệt", '/dong-gop/', $actorId, null, ['content_id' => $c->id])
                : NotificationService::notify($c->author_id, 'CONTENT_REJECTED', "Nội dung $t bị từ chối: ".(trim((string) ($details['comment'] ?? '')) ?: (self::REASON_LABELS[$details['reason_code'] ?? ''] ?? 'xem lý do trong mục Đóng góp')),
                    $c->type === 'COURSE' && $c->course_id ? "/dong-gop/khoa-hoc/{$c->course_id}/" : "/dong-gop/sua/{$c->id}/", $actorId, null, ['content_id' => $c->id]);
        }
        if ($audit && $actorId) {
            $label = $c->title.(isset($details['reason_code']) ? ' · '.(self::REASON_LABELS[$details['reason_code']] ?? $details['reason_code']) : '');
            app(SecurityEventsService::class)->audit($audit, $actorId, 'content', $c->id, ['target_label' => $label, 'type' => $c->type] + array_intersect_key($details ?? [], array_flip(['reason_code', 'comment', 'reason', 'note'])), request()->ip());
        }
    }

    /** Chủ sở hữu, hoặc Moderator trở lên. */
    public function find(string $id, array $actor, bool $ownerOnly = false): Content
    {
        $c = Content::find($id);
        $isMod = Authenticate::ROLE_RANK[$actor['role']] >= Authenticate::ROLE_RANK['MODERATOR'];
        if (! $c || ($c->author_id !== $actor['id'] && ($ownerOnly || ! $isMod))) {
            throw ApiError::notFound();
        }

        return $c;
    }

    /** Gắn tệp đính kèm của chính người tạo. */
    private function attachments(string $ownerId, array $ids): array
    {
        foreach ($ids as $up) {
            $this->uploads->own($ownerId, $up, 'CONTRIBUTION');
        }

        return array_values(array_unique($ids));
    }

    public function create(array $actor, array $d): Content
    {
        $now = Time::now();
        $c = Content::create([
            'id' => Crypto::newId(), 'type' => $d['type'], 'author_id' => $actor['id'], 'author_role' => $actor['role'],
            'title' => $d['title'], 'skills' => $d['skills'] ?? [], 'description' => $d['description'] ?? null, 'body' => $d['body'] ?? null,
            'attachment_upload_ids' => $this->attachments($actor['id'], $d['attachment_upload_ids'] ?? []),
            'reviewer_notes' => $d['reviewer_notes'] ?? null,
            'structured_content' => isset($d['structured_content']) ? StructuredContent::validate($d['structured_content']) : null,
            'copyright_confirmed' => (bool) ($d['copyright_confirmed'] ?? false), 'status' => 'DRAFT',
            'course_id' => $d['course_id'] ?? null, 'version' => 1, 'usage_count' => 0, 'created_at' => $now, 'updated_at' => $now,
        ]);
        $this->event($c, $actor['id'], 'CREATED');

        return $c;
    }

    /** PATCH: chỉ khi DRAFT/REJECTED; cần đúng phiên bản (If-Match) để không ghi đè thay đổi của tab khác. */
    public function update(Content $c, array $actor, array $d, ?string $ifMatch): Content
    {
        if (! in_array($c->status, ['DRAFT', 'REJECTED'], true)) {
            throw new ApiError(409, 'INVALID_STATE', 'Chỉ sửa được tài liệu ở trạng thái Nháp hoặc Bị từ chối');
        }
        if ($ifMatch !== null && trim($ifMatch, '"W/') !== (string) $c->version) {
            throw new ApiError(412, 'VERSION_CONFLICT', 'Tài liệu đã được sửa ở nơi khác. Vui lòng tải lại');
        }
        $fields = array_intersect_key($d, array_flip(['title', 'skills', 'description', 'body', 'reviewer_notes', 'copyright_confirmed']));
        if (array_key_exists('attachment_upload_ids', $d)) {
            $fields['attachment_upload_ids'] = $this->attachments($c->author_id, $d['attachment_upload_ids'] ?? []);
        }
        if (array_key_exists('structured_content', $d)) {
            $fields['structured_content'] = $d['structured_content'] === null ? null : StructuredContent::validate($d['structured_content']);
        }
        $c->update($fields + ['version' => $c->version + 1, 'updated_at' => Time::now()]);

        return $c;
    }

    public function submit(Content $c, array $actor, bool $copyright): Content
    {
        if (! in_array($c->status, ['DRAFT', 'REJECTED'], true)) {
            throw new ApiError(409, 'INVALID_STATE', 'Tài liệu không ở trạng thái gửi duyệt được');
        }
        if (! $copyright && ! $c->copyright_confirmed) {
            throw ApiError::validation(['copyright_confirmed' => 'Bạn cần xác nhận quyền chia sẻ nội dung']);
        }
        if (in_array($c->type, ['EXAM', 'QUESTION'], true) && ! $c->structured_content && ! $c->attachment_upload_ids) {
            throw ApiError::validation(['attachment_upload_ids' => 'Cần đính kèm tệp đề hoặc soạn đề có cấu trúc']);
        }
        $resubmit = $c->status === 'REJECTED';
        $c->update(['status' => 'PENDING', 'copyright_confirmed' => true, 'submitted_at' => Time::now(), 'reject_reason_code' => null, 'reject_comment' => null, 'version' => $c->version + 1, 'updated_at' => Time::now()]);
        $this->event($c, $actor['id'], $resubmit ? 'RESUBMITTED' : 'SUBMITTED');
        // Admin gửi = xuất bản ngay (không có cấp duyệt cao hơn).
        if ($c->author_role === 'ADMIN') {
            return $this->approve($c->fresh(), $actor, null, null, true);
        }

        return $c;
    }

    /** "Rút về nháp" (X6): PENDING → DRAFT. */
    public function withdraw(Content $c, array $actor): Content
    {
        if ($c->status !== 'PENDING') {
            throw new ApiError(409, 'INVALID_STATE', 'Chỉ rút được tài liệu đang chờ duyệt');
        }
        $c->update(['status' => 'DRAFT', 'submitted_at' => null, 'escalated_by' => null, 'locked_by' => null, 'locked_until' => null, 'version' => $c->version + 1, 'updated_at' => Time::now()]);
        $this->event($c, $actor['id'], 'WITHDRAWN');

        return $c;
    }

    /** Bản sửa của nội dung đã duyệt. Mỗi nội dung chỉ có một bản sửa đang mở. */
    public function revise(Content $c, array $actor): Content
    {
        if ($c->status !== 'APPROVED' || $c->revision_of) {
            throw new ApiError(409, 'INVALID_STATE', 'Chỉ tạo bản sửa cho nội dung đã duyệt');
        }
        $open = Content::query()->where('revision_of', $c->id)->whereIn('status', ['DRAFT', 'PENDING', 'REJECTED'])->first();
        if ($open) {
            return $open;
        }
        $now = Time::now();
        $r = Content::create([
            'id' => Crypto::newId(), 'type' => $c->type, 'author_id' => $c->author_id, 'author_role' => $c->author_role, 'title' => $c->title,
            'skills' => $c->skills, 'description' => $c->description, 'body' => $c->body, 'attachment_upload_ids' => $c->attachment_upload_ids,
            'reviewer_notes' => $c->reviewer_notes, 'structured_content' => $c->structured_content, 'copyright_confirmed' => false,
            'status' => 'DRAFT', 'revision_of' => $c->id, 'course_id' => $c->course_id, 'version' => 1, 'usage_count' => 0, 'created_at' => $now, 'updated_at' => $now,
        ]);
        $this->event($c, $actor['id'], 'REVISION_CREATED', ['revision_id' => $r->id]);
        $this->event($r, $actor['id'], 'CREATED', ['revision_of' => $c->id]);

        return $r;
    }

    /** Xóa: DRAFT/REJECTED → xóa hẳn; APPROVED → cần confirm_unpublish → REMOVED (lịch sử làm bài vẫn giữ). */
    public function delete(Content $c, array $actor, bool $confirmUnpublish): void
    {
        if ($c->status === 'PENDING') {
            throw new ApiError(409, 'INVALID_STATE', 'Hãy rút tài liệu về nháp trước khi xóa');
        }
        if ($c->status === 'APPROVED') {
            if (! $confirmUnpublish) {
                throw ApiError::validation(['confirm_unpublish' => 'Vui lòng xác nhận gỡ nội dung đã duyệt']);
            }
            $this->remove($c, $actor, 'Tác giả xóa');

            return;
        }
        if ($c->status === 'REMOVED') {
            throw new ApiError(409, 'INVALID_STATE', 'Tài liệu đã được gỡ');
        }
        $c->delete();
    }

    // ───────────── Kiểm duyệt ─────────────

    /** Vai trò tác giả mà người duyệt được duyệt (X3). */
    public static function reviewableRoles(string $role): array
    {
        return $role === 'ADMIN' ? ['CONTRIBUTOR', 'MODERATOR'] : ['CONTRIBUTOR'];
    }

    private function assertReviewer(Content $c, array $actor): void
    {
        if ($c->author_id === $actor['id'] || ! in_array($c->author_role, self::reviewableRoles($actor['role']), true)) {
            throw new ApiError(403, 'CANNOT_REVIEW_OWN_LEVEL', 'Bạn không thể duyệt nội dung này');
        }
        if ($c->escalated_by && $actor['role'] !== 'ADMIN') {
            throw new ApiError(403, 'CANNOT_REVIEW_OWN_LEVEL', 'Đề đã được gửi Admin duyệt');
        }
    }

    /** SCR38 "Gửi Admin duyệt": đề do Moderator soạn cấu trúc chỉ Admin được duyệt/từ chối. */
    public function escalate(Content $c, array $actor): Content
    {
        $this->assertReviewer($c, $actor);
        if ($c->status !== 'PENDING') {
            throw new ApiError(409, 'INVALID_STATE', 'Tài liệu không còn ở trạng thái chờ duyệt');
        }
        if (! StructuredContent::complete($c->type, $c->structured_content)) {
            throw new ApiError(409, 'STRUCTURE_INCOMPLETE', 'Đề chưa đủ điều kiện duyệt', ['checks' => array_map(fn ($x) => ['key' => $x[0], 'ok' => $x[1], 'label' => $x[2]], StructuredContent::checks($c->type, $c->structured_content))]);
        }
        $c->update(['escalated_by' => $actor['id'], 'locked_by' => null, 'locked_until' => null, 'updated_at' => Time::now()]);
        $this->event($c, $actor['id'], 'ESCALATED');

        return $c;
    }

    /** Khóa mềm 10 phút khi người duyệt mở xem (SCR-15). Trả người đang giữ khóa nếu là người khác. */
    public function lock(Content $c, array $actor): ?string
    {
        $now = Time::now();
        if ($c->locked_by && $c->locked_by !== $actor['id'] && $c->locked_until && $c->locked_until->isFuture()) {
            return $c->locked_by;
        }
        if ($c->status === 'PENDING') {
            Content::query()->where('id', $c->id)->update(['locked_by' => $actor['id'], 'locked_until' => Time::db($now->addMinutes(10))]);
        }

        return null;
    }

    public function approve(Content $c, array $actor, ?CarbonImmutable $publishAt, ?string $note, bool $self = false): Content
    {
        if (! $self) {
            $this->assertReviewer($c, $actor);
        }
        if (in_array($c->type, ['EXAM', 'QUESTION'], true) && ! StructuredContent::complete($c->type, $c->structured_content)) {
            throw new ApiError(409, 'STRUCTURE_INCOMPLETE', 'Đề chưa đủ điều kiện duyệt', ['checks' => array_map(fn ($x) => ['key' => $x[0], 'ok' => $x[1], 'label' => $x[2]], StructuredContent::checks($c->type, $c->structured_content))]);
        }
        return DB::transaction(function () use ($c, $actor, $publishAt, $note) {
            // Chỉ một người duyệt thành công: người sau nhận 409.
            $ok = Content::query()->where('id', $c->id)->where('status', 'PENDING')->update(['status' => 'APPROVED', 'reviewed_by' => $actor['id'], 'reviewed_at' => Time::db(), 'publish_at' => $publishAt ? Time::db($publishAt) : null, 'locked_by' => null, 'locked_until' => null]);
            if (! $ok) {
                throw new ApiError(409, 'INVALID_STATE', 'Tài liệu không còn ở trạng thái chờ duyệt');
            }
            $c->refresh();
            $target = $c->revision_of ? Content::findOrFail($c->revision_of) : $c;
            $this->publish($c, $target, $publishAt, $actor);
            $this->event($c, $actor['id'], 'APPROVED', array_filter(['note' => $note, 'publish_at' => $publishAt ? Time::iso($publishAt) : null]));
            if ($c->revision_of) {
                // Gộp bản sửa vào nội dung gốc; bản sửa không còn cần nữa.
                $target->update(['title' => $c->title, 'skills' => $c->skills, 'description' => $c->description, 'body' => $c->body, 'attachment_upload_ids' => $c->attachment_upload_ids,
                    'reviewer_notes' => $c->reviewer_notes, 'structured_content' => $c->structured_content, 'reviewed_by' => $actor['id'], 'reviewed_at' => Time::now(), 'version' => $target->version + 1, 'updated_at' => Time::now()]);
                $this->event($target, $actor['id'], 'REVISION_APPROVED', ['revision_id' => $c->id]);
                ContentEvent::query()->where('content_id', $c->id)->update(['content_id' => $target->id]);
                $c->delete();

                return $target->fresh();
            }

            return $c;
        });
    }

    /** Đưa nội dung đã duyệt tới người học. */
    private function publish(Content $src, Content $target, ?CarbonImmutable $publishAt, array $actor): void
    {
        switch ($src->type) {
            case 'EXAM':
                // Bản mới thành đề mới; đề cũ bị gỡ nhưng lịch sử làm bài trên đề cũ vẫn giữ.
                $examId = $this->exams->publish($src->structured_content, $src->title, $publishAt);
                if ($target->exam_id) {
                    Exam::query()->where('id', $target->exam_id)->update(['status' => 'REMOVED']);
                }
                $target->update(['exam_id' => $examId]);
                break;
            case 'POST':
                $fields = ['title' => $src->title, 'body_markdown' => (string) $src->body, 'body_html' => self::markdown($src->body), 'status' => 'PUBLISHED', 'publish_at' => $publishAt ?? Time::now(), 'updated_at' => Time::now()];
                if ($target->post_id && ($p = Post::find($target->post_id))) {
                    $p->update($fields);
                } else {
                    $p = Post::create($fields + ['id' => Crypto::newId(), 'author_id' => $src->author_id, 'content_id' => $target->id, 'category' => 'DISCUSSION', 'created_at' => Time::now()]);
                    $target->update(['post_id' => $p->id]);
                }
                break;
            case 'COURSE':
                if ($src->course_id && ($course = Course::find($src->course_id))) {
                    if ($course->revision_of) {
                        // Bản sửa của khóa đã xuất bản: gộp vào khóa gốc (CourseService::merge).
                        app(\App\Services\Courses\CourseService::class)->merge($course, $target->revision_of ? null : $target->id);
                    } else {
                        $course->update(['status' => 'PUBLISHED', 'published_at' => $publishAt ?? $course->published_at ?? Time::now(), 'updated_at' => Time::now()]);
                    }
                }
                break;
            default:
                // QUESTION / SAMPLE_ANSWER: vào thư viện để Mod/Admin dùng trong bài giảng.
        }
    }

    public function reject(Content $c, array $actor, string $reason, string $comment): Content
    {
        $this->assertReviewer($c, $actor);
        $ok = Content::query()->where('id', $c->id)->where('status', 'PENDING')->update(['status' => 'REJECTED', 'escalated_by' => null, 'reviewed_by' => $actor['id'], 'reviewed_at' => Time::db(), 'reject_reason_code' => $reason, 'reject_comment' => $comment, 'locked_by' => null, 'locked_until' => null]);
        if (! $ok) {
            throw new ApiError(409, 'INVALID_STATE', 'Tài liệu không còn ở trạng thái chờ duyệt');
        }
        $c->refresh();
        if ($c->course_id) {
            Course::query()->where('id', $c->course_id)->update(['status' => 'REJECTED']);
        }
        $this->event($c, $actor['id'], 'REJECTED', ['reason_code' => $reason, 'comment' => $comment]);

        return $c;
    }

    /** Gỡ nội dung đã duyệt ("Đã ẩn" = REMOVED). */
    public function remove(Content $c, array $actor, ?string $reason): Content
    {
        if ($c->status !== 'APPROVED') {
            throw new ApiError(409, 'INVALID_STATE', 'Chỉ gỡ được nội dung đang hiển thị');
        }
        $c->update(['status' => 'REMOVED', 'removed_reason' => $reason, 'updated_at' => Time::now()]);
        if ($c->exam_id) {
            Exam::query()->where('id', $c->exam_id)->update(['status' => 'REMOVED']);
        }
        if ($c->post_id) {
            Post::query()->where('id', $c->post_id)->update(['status' => 'REMOVED']);
        }
        if ($c->course_id) {
            Course::query()->where('id', $c->course_id)->update(['status' => 'ARCHIVED']);
        }
        $this->event($c, $actor['id'], 'REMOVED', array_filter(['reason' => $reason]));

        return $c;
    }

    public function restore(Content $c, array $actor): Content
    {
        if ($c->status !== 'REMOVED') {
            throw new ApiError(409, 'INVALID_STATE', 'Nội dung không ở trạng thái đã ẩn');
        }
        $c->update(['status' => 'APPROVED', 'removed_reason' => null, 'updated_at' => Time::now()]);
        if ($c->exam_id) {
            Exam::query()->where('id', $c->exam_id)->update(['status' => 'PUBLISHED']);
        }
        if ($c->post_id) {
            Post::query()->where('id', $c->post_id)->update(['status' => 'PUBLISHED']);
        }
        if ($c->course_id) {
            Course::query()->where('id', $c->course_id)->update(['status' => 'PUBLISHED']);
        }
        $this->event($c, $actor['id'], 'RESTORED');

        return $c;
    }

    // ───────────── Hiển thị ─────────────

    /** Trạng thái hiển thị: "Đã lên lịch" là APPROVED có publish_at ở tương lai (A07). */
    public static function displayStatus(Content $c): string
    {
        return $c->status === 'APPROVED' && $c->publish_at && $c->publish_at->isFuture() ? 'SCHEDULED' : $c->status;
    }

    public function row(Content $c, array $users = []): array
    {
        $a = $users[$c->author_id] ?? null;

        return [
            'id' => $c->id, 'type' => $c->type, 'title' => $c->title, 'skills' => $c->skills, 'status' => $c->status, 'display_status' => self::displayStatus($c),
            'revision_of' => $c->revision_of, 'author' => $a ? ['id' => $a->id, 'name' => $a->display_name ?? $a->full_name, 'role' => $c->author_role] : null,
            'submitted_at' => Time::iso($c->submitted_at), 'reviewed_at' => Time::iso($c->reviewed_at), 'updated_at' => Time::iso($c->updated_at), 'created_at' => Time::iso($c->created_at),
            'publish_at' => Time::iso($c->publish_at), 'usage_count' => $c->usage_count, 'reject_reason_code' => $c->reject_reason_code, 'reject_comment' => $c->reject_comment, 'course_id' => $c->course_id,
        ];
    }

    /** @return array<string, User> */
    public static function users(iterable $ids): array
    {
        return User::query()->whereIn('id', collect($ids)->filter()->unique()->values())->get(['id', 'full_name', 'display_name', 'avatar_key', 'role'])->keyBy('id')->all();
    }

    public function detail(Content $c, bool $forReviewer): array
    {
        $events = ContentEvent::query()->where('content_id', $c->id)->orderBy('created_at')->get();
        $users = self::users(array_merge([$c->author_id, $c->reviewed_by, $c->locked_by], $events->pluck('actor_id')->all()));
        $files = \App\Models\Upload::query()->whereIn('id', $c->attachment_upload_ids ?? [])->get(['id', 'original_name', 'mime', 'size']);
        $name = fn (?string $id) => $id && isset($users[$id]) ? ($users[$id]->display_name ?? $users[$id]->full_name) : null;

        return $this->row($c, $users) + [
            'description' => $c->description, 'body' => $c->body, 'version' => $c->version, 'copyright_confirmed' => $c->copyright_confirmed,
            'reviewer_notes' => $c->reviewer_notes, 'structured_content' => $c->structured_content,
            'checks' => in_array($c->type, ['EXAM', 'QUESTION'], true) ? array_map(fn ($x) => ['key' => $x[0], 'ok' => $x[1], 'label' => $x[2]], StructuredContent::checks($c->type, $c->structured_content)) : [],
            'attachments' => $files->map(fn ($f) => ['id' => $f->id, 'name' => $f->original_name, 'mime' => $f->mime, 'size' => $f->size])->values(),
            'exam_id' => $c->exam_id, 'course_id' => $c->course_id, 'post_id' => $c->post_id, 'removed_reason' => $c->removed_reason,
            'escalated' => (bool) $c->escalated_by,
            'locked_by' => $forReviewer && $c->locked_by && $c->locked_until?->isFuture() ? ['id' => $c->locked_by, 'name' => $name($c->locked_by)] : null,
            'timeline' => $events->map(fn ($e) => ['action' => $e->action, 'actor' => $name($e->actor_id), 'details' => $e->details, 'at' => Time::iso($e->created_at)])->values(),
        ];
    }
}
