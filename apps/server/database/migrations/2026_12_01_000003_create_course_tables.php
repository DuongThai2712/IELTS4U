<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Module 2 — khóa học, chương, bài giảng, video (HLS), flashcard, đăng ký học, tiến độ, đánh giá (docs/02 mục 7). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('courses', function (Blueprint $t) {
            $t->string('id', 26)->primary();
            $t->string('author_id', 26)->index();
            $t->string('content_id', 26)->nullable(); // vòng đời duyệt (hàng chờ loại COURSE)
            $t->string('title', 120);
            $t->string('short_description', 300)->nullable();
            $t->mediumText('description')->nullable();
            $t->json('learn_points'); // "Bạn sẽ học được gì?"
            $t->string('level', 16)->nullable(); // BEGINNER | INTERMEDIATE | ADVANCED
            $t->json('skills');
            $t->string('cover_key')->nullable();
            $t->string('status', 10)->default('DRAFT'); // DRAFT | PENDING | PUBLISHED | REJECTED | ARCHIVED
            $t->dateTime('published_at', 3)->nullable();
            $t->unsignedInteger('enroll_count')->default(0);
            $t->unsignedInteger('rating_sum')->default(0);
            $t->unsignedInteger('rating_count')->default(0);
            $t->dateTime('created_at', 3)->useCurrent();
            $t->dateTime('updated_at', 3)->useCurrent();
            $t->index(['status', 'published_at']);
            $t->foreign('author_id')->references('id')->on('users')->cascadeOnDelete();
        });

        Schema::create('chapters', function (Blueprint $t) {
            $t->string('id', 26)->primary();
            $t->string('course_id', 26);
            $t->unsignedSmallInteger('order');
            $t->string('title', 200);
            $t->index(['course_id', 'order']);
            $t->foreign('course_id')->references('id')->on('courses')->cascadeOnDelete();
        });

        Schema::create('videos', function (Blueprint $t) {
            $t->string('id', 26)->primary();
            $t->string('owner_id', 26);
            $t->string('status', 12)->default('UPLOADING'); // UPLOADING | PROCESSING | READY | FAILED
            $t->unsignedBigInteger('size');
            $t->unsignedBigInteger('received')->default(0);
            $t->string('original_name')->nullable();
            $t->string('source_key')->nullable();
            $t->string('hls_prefix')->nullable(); // thư mục chứa index.m3u8 + các đoạn .ts
            $t->unsignedInteger('duration_seconds')->nullable();
            $t->text('error')->nullable();
            $t->dateTime('created_at', 3)->useCurrent();
            $t->foreign('owner_id')->references('id')->on('users')->cascadeOnDelete();
        });

        Schema::create('lessons', function (Blueprint $t) {
            $t->string('id', 26)->primary();
            $t->string('chapter_id', 26);
            $t->unsignedSmallInteger('order');
            $t->string('title', 200);
            $t->string('type', 16); // VIDEO | READING | EXERCISE | FLASHCARD_SET
            $t->text('description')->nullable();
            $t->mediumText('body_markdown')->nullable(); // READING
            $t->mediumText('body_html')->nullable();
            $t->unsignedSmallInteger('reading_minutes')->nullable();
            $t->string('video_id', 26)->nullable();
            $t->string('subtitle_upload_id', 26)->nullable();
            $t->unsignedInteger('duration_seconds')->nullable();
            $t->json('attachment_upload_ids');
            $t->longText('exercise')->nullable(); // JSON: câu hỏi (mô hình Question mục 4.1) + id tài liệu thư viện dùng lại
            $t->dateTime('updated_at', 3)->useCurrent();
            $t->index(['chapter_id', 'order']);
            $t->foreign('chapter_id')->references('id')->on('chapters')->cascadeOnDelete();
        });

        Schema::create('flashcards', function (Blueprint $t) {
            $t->string('id', 26)->primary();
            $t->string('lesson_id', 26);
            $t->unsignedSmallInteger('order');
            $t->string('front', 500);
            $t->text('back');
            $t->text('example')->nullable();
            $t->string('audio_upload_id', 26)->nullable();
            $t->index(['lesson_id', 'order']);
            $t->foreign('lesson_id')->references('id')->on('lessons')->cascadeOnDelete();
        });

        // Lặp lại ngắt quãng SM-2 theo từng người, từng thẻ.
        Schema::create('flashcard_reviews', function (Blueprint $t) {
            $t->string('user_id', 26);
            $t->string('card_id', 26);
            $t->float('ease')->default(2.5);
            $t->unsignedSmallInteger('interval_days')->default(0);
            $t->unsignedSmallInteger('repetitions')->default(0);
            $t->dateTime('due_at', 3);
            $t->dateTime('reviewed_at', 3);
            $t->primary(['user_id', 'card_id']);
            $t->index(['user_id', 'due_at']);
            $t->foreign('user_id')->references('id')->on('users')->cascadeOnDelete();
            $t->foreign('card_id')->references('id')->on('flashcards')->cascadeOnDelete();
        });

        Schema::create('enrollments', function (Blueprint $t) {
            $t->string('user_id', 26);
            $t->string('course_id', 26);
            $t->dateTime('created_at', 3)->useCurrent();
            $t->dateTime('last_lesson_at', 3)->nullable();
            $t->string('last_lesson_id', 26)->nullable();
            $t->primary(['user_id', 'course_id']);
            $t->foreign('user_id')->references('id')->on('users')->cascadeOnDelete();
            $t->foreign('course_id')->references('id')->on('courses')->cascadeOnDelete();
        });

        Schema::create('lesson_progress', function (Blueprint $t) {
            $t->string('user_id', 26);
            $t->string('lesson_id', 26);
            $t->dateTime('completed_at', 3)->nullable();
            $t->unsignedInteger('position_seconds')->nullable();
            $t->dateTime('updated_at', 3)->useCurrent();
            $t->primary(['user_id', 'lesson_id']);
            $t->foreign('user_id')->references('id')->on('users')->cascadeOnDelete();
            $t->foreign('lesson_id')->references('id')->on('lessons')->cascadeOnDelete();
        });

        Schema::create('course_reviews', function (Blueprint $t) {
            $t->string('course_id', 26);
            $t->string('user_id', 26);
            $t->unsignedTinyInteger('stars');
            $t->text('comment')->nullable();
            $t->boolean('featured')->default(false);
            $t->dateTime('created_at', 3)->useCurrent();
            $t->dateTime('updated_at', 3)->useCurrent();
            $t->primary(['course_id', 'user_id']);
            $t->foreign('course_id')->references('id')->on('courses')->cascadeOnDelete();
            $t->foreign('user_id')->references('id')->on('users')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        foreach (['course_reviews', 'lesson_progress', 'enrollments', 'flashcard_reviews', 'flashcards', 'lessons', 'videos', 'chapters', 'courses'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
