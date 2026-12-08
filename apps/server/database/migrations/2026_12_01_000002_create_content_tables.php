<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Module 2 — nội dung đóng góp & kiểm duyệt (docs/02 mục 6): tài liệu, lịch sử duyệt, nhãn,
 * bài đăng/diễn đàn, bình luận, lượt thích, báo cáo vi phạm.
 */
return new class extends Migration
{
    public function up(): void
    {
        // "Tài liệu" đi qua vòng đời DRAFT → PENDING → APPROVED/REJECTED → REMOVED (mục 6.1).
        Schema::create('contents', function (Blueprint $t) {
            $t->string('id', 26)->primary();
            $t->string('type', 16); // EXAM | QUESTION | SAMPLE_ANSWER | POST | COURSE
            $t->string('author_id', 26)->index();
            $t->string('author_role', 16); // vai trò lúc tạo: CONTRIBUTOR | MODERATOR | ADMIN (phạm vi duyệt X3)
            $t->string('title', 120);
            $t->json('skills');
            $t->text('description')->nullable();
            $t->mediumText('body')->nullable(); // POST: nội dung Markdown; SAMPLE_ANSWER: bài mẫu
            $t->json('attachment_upload_ids');
            $t->text('reviewer_notes')->nullable(); // chỉ người duyệt thấy
            $t->longText('structured_content')->nullable(); // JSON đề/câu hỏi có cấu trúc (mục 4.1, 6.3)
            $t->boolean('copyright_confirmed')->default(false);
            $t->string('status', 10)->default('DRAFT'); // DRAFT | PENDING | APPROVED | REJECTED | REMOVED
            $t->string('revision_of', 26)->nullable()->index(); // bản sửa của nội dung đã duyệt
            $t->dateTime('publish_at', 3)->nullable(); // APPROVED + tương lai = "Đã lên lịch"
            $t->dateTime('submitted_at', 3)->nullable();
            $t->string('reviewed_by', 26)->nullable();
            $t->dateTime('reviewed_at', 3)->nullable();
            $t->string('reject_reason_code', 20)->nullable();
            $t->text('reject_comment')->nullable();
            $t->string('removed_reason', 500)->nullable();
            $t->unsignedInteger('usage_count')->default(0); // "Lượt dùng"
            $t->string('locked_by', 26)->nullable(); // khóa mềm 10 phút khi Mod mở xem
            $t->dateTime('locked_until', 3)->nullable();
            $t->string('exam_id', 64)->nullable(); // EXAM đã xuất bản
            $t->string('course_id', 26)->nullable(); // COURSE
            $t->string('post_id', 26)->nullable(); // POST đã xuất bản
            $t->unsignedInteger('version')->default(1); // If-Match
            $t->dateTime('created_at', 3)->useCurrent();
            $t->dateTime('updated_at', 3)->useCurrent();
            $t->index(['status', 'type', 'submitted_at']);
            $t->index(['author_id', 'status', 'updated_at']);
            $t->foreign('author_id')->references('id')->on('users')->cascadeOnDelete();
        });

        Schema::create('content_events', function (Blueprint $t) {
            $t->string('id', 26)->primary();
            $t->string('content_id', 26);
            $t->string('actor_id', 26)->nullable();
            $t->string('action', 24); // CREATED | SUBMITTED | WITHDRAWN | APPROVED | REJECTED | REMOVED | RESTORED | REVISION_CREATED | DELETED
            $t->json('details')->nullable();
            $t->dateTime('created_at', 3)->useCurrent();
            $t->index(['content_id', 'created_at']);
            $t->foreign('content_id')->references('id')->on('contents')->cascadeOnDelete();
        });

        Schema::create('tags', function (Blueprint $t) {
            $t->string('id', 26)->primary();
            $t->string('name', 50)->unique();
            $t->dateTime('created_at', 3)->useCurrent();
        });
        Schema::create('content_tag', function (Blueprint $t) {
            $t->string('content_id', 26);
            $t->string('tag_id', 26);
            $t->primary(['content_id', 'tag_id']);
            $t->foreign('content_id')->references('id')->on('contents')->cascadeOnDelete();
            $t->foreign('tag_id')->references('id')->on('tags')->cascadeOnDelete();
        });

        // Bài đăng / Diễn đàn (mục 6.6).
        Schema::create('posts', function (Blueprint $t) {
            $t->string('id', 26)->primary();
            $t->string('author_id', 26)->index();
            $t->string('content_id', 26)->nullable(); // bài do Contributor gửi (qua duyệt)
            $t->string('category', 12); // ANNOUNCEMENT | TIP | NEWS | DISCUSSION
            $t->string('title', 200);
            $t->mediumText('body_markdown');
            $t->mediumText('body_html'); // đã lọc theo danh sách trắng
            $t->string('cover_upload_id', 26)->nullable();
            $t->string('status', 10)->default('DRAFT'); // DRAFT | PUBLISHED | REMOVED
            $t->dateTime('publish_at', 3)->nullable(); // PUBLISHED + tương lai = "Đã lên lịch"
            $t->boolean('pinned')->default(false);
            $t->boolean('comments_locked')->default(false);
            $t->unsignedInteger('like_count')->default(0);
            $t->unsignedInteger('comment_count')->default(0);
            $t->unsignedInteger('view_count')->default(0);
            $t->dateTime('created_at', 3)->useCurrent();
            $t->dateTime('updated_at', 3)->useCurrent();
            $t->index(['status', 'publish_at']);
            $t->foreign('author_id')->references('id')->on('users')->cascadeOnDelete();
        });

        Schema::create('comments', function (Blueprint $t) {
            $t->string('id', 26)->primary();
            $t->string('post_id', 26);
            $t->string('author_id', 26);
            $t->string('parent_id', 26)->nullable(); // trả lời (lồng tối đa 2 cấp)
            $t->text('body');
            $t->unsignedInteger('like_count')->default(0);
            $t->unsignedInteger('reply_count')->default(0);
            $t->dateTime('edited_at', 3)->nullable();
            $t->dateTime('deleted_at', 3)->nullable();
            $t->dateTime('created_at', 3)->useCurrent();
            $t->index(['post_id', 'parent_id', 'created_at']);
            $t->foreign('post_id')->references('id')->on('posts')->cascadeOnDelete();
            $t->foreign('author_id')->references('id')->on('users')->cascadeOnDelete();
        });

        Schema::create('likes', function (Blueprint $t) {
            $t->string('user_id', 26);
            $t->string('target_type', 8); // POST | COMMENT
            $t->string('target_id', 26);
            $t->dateTime('created_at', 3)->useCurrent();
            $t->primary(['user_id', 'target_type', 'target_id']);
            $t->foreign('user_id')->references('id')->on('users')->cascadeOnDelete();
        });

        // Báo cáo vi phạm (mục 6.7). Mỗi người báo cáo mỗi đối tượng 1 lần.
        Schema::create('reports', function (Blueprint $t) {
            $t->string('id', 26)->primary();
            $t->string('reporter_id', 26);
            $t->string('target_type', 8); // CONTENT | POST | COMMENT | USER | MESSAGE
            $t->string('target_id', 64);
            $t->string('target_owner_id', 26)->nullable(); // "Người đăng"
            $t->string('target_title', 200)->nullable();
            $t->string('reason_code', 20); // WRONG_ANSWER | COPYRIGHT | SPAM_HARASSMENT | HARD_TO_UNDERSTAND | OTHER
            $t->text('detail')->nullable();
            $t->string('status', 10)->default('OPEN'); // OPEN | RESOLVED | DISMISSED
            $t->string('resolved_action', 16)->nullable(); // DISMISS | WARN_AUTHOR | REMOVE_CONTENT
            $t->string('resolved_by', 26)->nullable();
            $t->text('resolution_note')->nullable();
            $t->dateTime('resolved_at', 3)->nullable();
            $t->dateTime('created_at', 3)->useCurrent();
            $t->unique(['reporter_id', 'target_type', 'target_id']);
            $t->index(['status', 'target_type', 'target_id']);
            $t->foreign('reporter_id')->references('id')->on('users')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        foreach (['reports', 'likes', 'comments', 'posts', 'content_tag', 'tags', 'content_events', 'contents'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
