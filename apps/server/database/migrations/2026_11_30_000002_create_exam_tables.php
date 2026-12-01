<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Module 1 + A-IELTS — tải tệp, đề thi, lượt làm bài, chấm AI, chatbot (docs/02 mục 1.6, 4, 10). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('uploads', function (Blueprint $t) {
            $t->string('id', 26)->primary();
            $t->string('owner_id', 26);
            $t->string('purpose', 20); // AVATAR | HANDWRITING | SPEAKING_ANSWER | CHAT_ATTACHMENT | EXAM_MEDIA
            $t->string('status', 10); // READY | REJECTED
            $t->string('mime', 100);
            $t->unsignedInteger('size');
            $t->string('storage_key');
            $t->string('original_name')->nullable();
            $t->char('sha256', 64);
            $t->dateTime('referenced_at', 3)->nullable(); // chưa tham chiếu sau 24 giờ thì xóa
            $t->dateTime('created_at', 3)->useCurrent();
            $t->index(['owner_id', 'created_at']);
            $t->index(['referenced_at', 'created_at']);
            $t->foreign('owner_id')->references('id')->on('users')->cascadeOnDelete();
        });

        Schema::create('exams', function (Blueprint $t) {
            $t->string('id', 64)->primary();
            $t->string('title', 200);
            $t->string('source', 32); // CAMBRIDGE_IELTS | CAMBRIDGE_PRACTICE_PLUS | IELTS_TRAINER | ACTUAL_TEST
            $t->string('status', 12)->default('DRAFT'); // DRAFT | PUBLISHED | REMOVED
            $t->string('cover_key')->nullable();
            $t->dateTime('published_at', 3)->nullable();
            $t->unsignedInteger('rating_sum')->default(0);
            $t->unsignedInteger('rating_count')->default(0);
            $t->unsignedInteger('attempt_count')->default(0);
            $t->dateTime('created_at', 3)->useCurrent();
            $t->dateTime('updated_at', 3)->useCurrent();
            $t->index(['status', 'published_at']);
        });

        Schema::create('exam_sections', function (Blueprint $t) {
            $t->string('id', 64)->primary();
            $t->string('exam_id', 64);
            $t->string('skill', 10); // LISTENING | READING | WRITING | SPEAKING
            $t->unsignedSmallInteger('duration_minutes');
            $t->string('audio_key')->nullable();
            $t->unique(['exam_id', 'skill']);
            $t->foreign('exam_id')->references('id')->on('exams')->cascadeOnDelete();
        });

        // Part của Listening/Speaking, passage của Reading, task của Writing.
        Schema::create('exam_parts', function (Blueprint $t) {
            $t->string('id', 64)->primary();
            $t->string('section_id', 64);
            $t->unsignedSmallInteger('order');
            $t->string('title', 200);
            $t->json('stimulus'); // { passage?, prompt?, imageKey?, cueCard?, audioStartSec? }
            $t->json('timing')->nullable(); // Speaking: { prepSeconds, answerSeconds }
            $t->unique(['section_id', 'order']);
            $t->foreign('section_id')->references('id')->on('exam_sections')->cascadeOnDelete();
        });

        Schema::create('question_groups', function (Blueprint $t) {
            $t->string('id', 64)->primary();
            $t->string('part_id', 64);
            $t->unsignedSmallInteger('order');
            $t->text('instructions');
            $t->string('type', 24);
            $t->json('options')->nullable();
            $t->unique(['part_id', 'order']);
            $t->foreign('part_id')->references('id')->on('exam_parts')->cascadeOnDelete();
        });

        // answer_key KHÔNG BAO GIỜ gửi cho học viên trước khi nộp.
        Schema::create('questions', function (Blueprint $t) {
            $t->string('id', 64)->primary();
            $t->string('group_id', 64);
            $t->unsignedSmallInteger('number');
            $t->text('prompt');
            $t->json('options')->nullable();
            $t->json('answer_key')->nullable(); // { accept[] } | { choice } | { choices[] }
            $t->unsignedSmallInteger('word_limit')->nullable();
            $t->index(['group_id', 'number']);
            $t->foreign('group_id')->references('id')->on('question_groups')->cascadeOnDelete();
        });

        Schema::create('exam_reviews', function (Blueprint $t) {
            $t->string('exam_id', 64);
            $t->string('user_id', 26);
            $t->unsignedTinyInteger('stars');
            $t->text('comment')->nullable();
            $t->dateTime('created_at', 3)->useCurrent();
            $t->dateTime('updated_at', 3)->useCurrent();
            $t->primary(['exam_id', 'user_id']);
            $t->foreign('exam_id')->references('id')->on('exams')->cascadeOnDelete();
            $t->foreign('user_id')->references('id')->on('users')->cascadeOnDelete();
        });

        Schema::create('attempts', function (Blueprint $t) {
            $t->string('id', 26)->primary();
            $t->string('user_id', 26);
            $t->string('exam_id', 64);
            $t->string('mode', 12); // PRACTICE | SIMULATION | FULL_TEST
            $t->string('skill', 10)->nullable(); // null khi FULL_TEST
            $t->json('part_ids');
            $t->unsignedSmallInteger('time_limit_minutes')->nullable();
            $t->string('status', 12)->default('IN_PROGRESS'); // IN_PROGRESS | GRADING | GRADED | AI_FAILED | CANCELLED
            $t->string('current_skill', 10)->nullable();
            $t->json('finished_skills');
            $t->dateTime('started_at', 3)->useCurrent();
            $t->dateTime('deadline_at', 3)->nullable();
            $t->dateTime('submitted_at', 3)->nullable();
            $t->string('submitted_by', 8)->nullable(); // USER | TIMER
            $t->unsignedInteger('client_seq')->default(0);
            $t->decimal('band_overall', 2, 1)->nullable();
            $t->index(['user_id', 'status']);
            $t->index(['user_id', 'exam_id', 'skill', 'mode', 'status']);
            $t->index(['status', 'deadline_at']);
            $t->foreign('user_id')->references('id')->on('users')->cascadeOnDelete();
            $t->foreign('exam_id')->references('id')->on('exams')->cascadeOnDelete();
        });

        Schema::create('attempt_answers', function (Blueprint $t) {
            $t->string('attempt_id', 26);
            $t->string('question_id', 64);
            $t->json('value');
            $t->boolean('correct')->nullable();
            $t->dateTime('updated_at', 3)->useCurrent();
            $t->primary(['attempt_id', 'question_id']);
            $t->foreign('attempt_id')->references('id')->on('attempts')->cascadeOnDelete();
        });

        Schema::create('writing_answers', function (Blueprint $t) {
            $t->string('attempt_id', 26);
            $t->string('part_id', 64);
            $t->mediumText('text');
            $t->json('handwriting_upload_ids');
            $t->string('ocr_status', 8)->default('NONE'); // NONE | PENDING | DONE | FAILED
            $t->mediumText('ocr_text')->nullable();
            $t->float('ocr_confidence')->nullable();
            $t->dateTime('updated_at', 3)->useCurrent();
            $t->primary(['attempt_id', 'part_id']);
            $t->foreign('attempt_id')->references('id')->on('attempts')->cascadeOnDelete();
        });

        Schema::create('speaking_recordings', function (Blueprint $t) {
            $t->string('attempt_id', 26);
            $t->string('question_id', 64);
            $t->string('upload_id', 26);
            $t->unsignedInteger('duration_ms');
            $t->text('transcript')->nullable();
            $t->json('words')->nullable();
            $t->dateTime('updated_at', 3)->useCurrent();
            $t->primary(['attempt_id', 'question_id']);
            $t->foreign('attempt_id')->references('id')->on('attempts')->cascadeOnDelete();
        });

        Schema::create('skill_results', function (Blueprint $t) {
            $t->string('attempt_id', 26);
            $t->string('skill', 10);
            $t->decimal('band', 2, 1)->nullable();
            $t->unsignedSmallInteger('correct')->nullable();
            $t->unsignedSmallInteger('total')->nullable();
            $t->json('criteria')->nullable();
            $t->json('feedback')->nullable();
            $t->boolean('ai_generated')->default(false);
            $t->dateTime('created_at', 3)->useCurrent();
            $t->primary(['attempt_id', 'skill']);
            $t->foreign('attempt_id')->references('id')->on('attempts')->cascadeOnDelete();
        });

        Schema::create('ai_jobs', function (Blueprint $t) {
            $t->string('id', 64)->primary();
            $t->string('type', 20); // AI_OCR | AI_STT | AI_GRADE_WRITING | AI_GRADE_SPEAKING
            $t->string('attempt_id', 26)->nullable()->index();
            $t->string('ref_id', 64)->nullable();
            $t->string('status', 8)->default('QUEUED'); // QUEUED | RUNNING | DONE | FAILED
            $t->unsignedSmallInteger('tries')->default(0);
            $t->string('model_version', 64)->nullable();
            $t->json('output')->nullable();
            $t->text('error')->nullable();
            $t->json('usage')->nullable();
            $t->dateTime('created_at', 3)->useCurrent();
            $t->dateTime('finished_at', 3)->nullable();
            $t->index(['status', 'created_at']);
            $t->foreign('attempt_id')->references('id')->on('attempts')->cascadeOnDelete();
        });

        Schema::create('chat_sessions', function (Blueprint $t) {
            $t->string('id', 26)->primary();
            $t->string('user_id', 26);
            $t->string('title', 80)->nullable();
            $t->dateTime('created_at', 3)->useCurrent();
            $t->dateTime('updated_at', 3)->useCurrent();
            $t->index(['user_id', 'updated_at']);
            $t->foreign('user_id')->references('id')->on('users')->cascadeOnDelete();
        });

        Schema::create('chat_messages', function (Blueprint $t) {
            $t->string('id', 26)->primary();
            $t->string('session_id', 26);
            $t->string('role', 10); // user | assistant
            $t->mediumText('content');
            $t->json('attachments');
            $t->json('usage')->nullable();
            $t->dateTime('created_at', 3)->useCurrent();
            $t->index(['session_id', 'created_at']);
            $t->foreign('session_id')->references('id')->on('chat_sessions')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        foreach (['chat_messages', 'chat_sessions', 'ai_jobs', 'skill_results', 'speaking_recordings', 'writing_answers', 'attempt_answers', 'attempts', 'exam_reviews', 'questions', 'question_groups', 'exam_parts', 'exam_sections', 'exams', 'uploads'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
