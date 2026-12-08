<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Module 6 — bạn bè, lời mời, hội thoại 1-1, tin nhắn (mã hóa khi lưu), thông báo, ngày học (streak) — docs/15.
 */
return new class extends Migration
{
    public function up(): void
    {
        // Quan hệ bạn bè: một dòng cho mỗi cặp, user_a < user_b.
        Schema::create('friendships', function (Blueprint $t) {
            $t->string('user_a', 26);
            $t->string('user_b', 26);
            $t->dateTime('created_at', 3)->useCurrent();
            $t->primary(['user_a', 'user_b']);
            $t->index('user_b');
            $t->foreign('user_a')->references('id')->on('users')->cascadeOnDelete();
            $t->foreign('user_b')->references('id')->on('users')->cascadeOnDelete();
        });

        Schema::create('friend_requests', function (Blueprint $t) {
            $t->string('id', 26)->primary();
            $t->string('from_id', 26);
            $t->string('to_id', 26);
            $t->string('status', 10)->default('PENDING'); // PENDING | ACCEPTED | DECLINED | CANCELLED
            $t->dateTime('created_at', 3)->useCurrent();
            $t->dateTime('responded_at', 3)->nullable();
            $t->index(['to_id', 'status', 'created_at']);
            $t->index(['from_id', 'status', 'created_at']);
            $t->foreign('from_id')->references('id')->on('users')->cascadeOnDelete();
            $t->foreign('to_id')->references('id')->on('users')->cascadeOnDelete();
        });

        Schema::create('conversations', function (Blueprint $t) {
            $t->string('id', 26)->primary();
            $t->string('user_a', 26);
            $t->string('user_b', 26);
            $t->string('last_message_id', 26)->nullable();
            $t->dateTime('last_message_at', 3)->nullable();
            $t->dateTime('created_at', 3)->useCurrent();
            $t->unique(['user_a', 'user_b']);
            $t->index('user_b');
            $t->foreign('user_a')->references('id')->on('users')->cascadeOnDelete();
            $t->foreign('user_b')->references('id')->on('users')->cascadeOnDelete();
        });

        Schema::create('conversation_members', function (Blueprint $t) {
            $t->string('conversation_id', 26);
            $t->string('user_id', 26);
            $t->string('last_read_id', 26)->nullable();
            $t->dateTime('last_read_at', 3)->nullable();
            $t->primary(['conversation_id', 'user_id']);
            $t->index('user_id');
            $t->foreign('conversation_id')->references('id')->on('conversations')->cascadeOnDelete();
        });

        // id là ULID (tăng dần theo thời gian) → phân trang "before" theo id.
        Schema::create('messages', function (Blueprint $t) {
            $t->string('id', 26)->primary();
            $t->string('conversation_id', 26);
            $t->string('sender_id', 26);
            $t->string('client_message_id', 64);
            $t->text('body_enc')->nullable(); // nội dung đã mã hóa (Crypt, APP_KEY)
            $t->string('attachment_upload_id', 26)->nullable();
            $t->dateTime('deleted_at', 3)->nullable(); // thu hồi
            $t->dateTime('created_at', 3)->useCurrent();
            $t->unique(['sender_id', 'client_message_id']);
            $t->index(['conversation_id', 'id']);
            $t->foreign('conversation_id')->references('id')->on('conversations')->cascadeOnDelete();
        });

        Schema::create('notifications', function (Blueprint $t) {
            $t->string('id', 26)->primary();
            $t->string('user_id', 26);
            $t->string('type', 32);
            $t->string('actor_id', 26)->nullable();
            $t->string('group_key', 64)->nullable(); // gộp tin nhắn theo hội thoại
            $t->json('data');
            $t->dateTime('read_at', 3)->nullable();
            $t->dateTime('created_at', 3)->useCurrent();
            $t->index(['user_id', 'created_at']);
            $t->index(['user_id', 'read_at']);
            $t->index(['user_id', 'group_key']);
            $t->foreign('user_id')->references('id')->on('users')->cascadeOnDelete();
        });

        // Ngày có hoạt động học (nộp bài, hoàn thành bài học, ôn flashcard) theo giờ VN → streak.
        Schema::create('learning_days', function (Blueprint $t) {
            $t->string('user_id', 26);
            $t->date('day');
            $t->primary(['user_id', 'day']);
        });

        Schema::table('learning_goals', function (Blueprint $t) {
            $t->date('reminded_on')->nullable(); // ngày đã gửi thông báo nhắc học
        });
    }

    public function down(): void
    {
        Schema::table('learning_goals', fn (Blueprint $t) => $t->dropColumn('reminded_on'));
        foreach (['learning_days', 'notifications', 'messages', 'conversation_members', 'conversations', 'friend_requests', 'friendships'] as $x) {
            Schema::dropIfExists($x);
        }
    }
};
