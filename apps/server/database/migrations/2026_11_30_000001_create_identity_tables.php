<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Module 7 — tài khoản, phiên, bảo mật (docs/02 mục 3, 11).
 * Mảng / dữ liệu có cấu trúc lưu dạng JSON (MariaDB không có kiểu mảng).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('users', function (Blueprint $t) {
            $t->string('id', 26)->primary(); // ULID
            $t->string('user_code', 20)->unique();
            $t->string('email', 254)->unique(); // chữ thường
            $t->string('password_hash');
            $t->string('full_name', 100);
            $t->string('display_name', 100)->nullable();
            $t->date('birth_date')->nullable();
            $t->text('bio')->nullable();
            $t->string('avatar_key')->nullable();
            $t->string('role', 16)->default('USER')->index(); // USER | CONTRIBUTOR | MODERATOR | ADMIN
            $t->string('status', 24)->default('PENDING_VERIFICATION'); // PENDING_VERIFICATION | ACTIVE | LOCKED
            $t->unsignedInteger('token_version')->default(0);
            $t->dateTime('email_verified_at', 3)->nullable();
            $t->dateTime('locked_until', 3)->nullable();
            $t->string('lock_reason', 500)->nullable();
            $t->string('signup_ip', 45)->nullable()->index();
            $t->boolean('flagged_signup_ip')->default(false);
            $t->dateTime('last_active_at', 3)->nullable();
            $t->dateTime('created_at', 3)->useCurrent()->index();
            $t->dateTime('updated_at', 3)->useCurrent();
        });

        Schema::create('sessions', function (Blueprint $t) {
            $t->string('id', 26)->primary(); // = sid trong JWT
            $t->string('user_id', 26);
            $t->string('device_fingerprint', 128);
            $t->string('device_name', 120);
            $t->string('ip', 45);
            $t->string('location', 120)->nullable();
            $t->dateTime('created_at', 3)->useCurrent();
            $t->dateTime('last_active_at', 3)->useCurrent();
            $t->dateTime('absolute_expires_at', 3);
            $t->dateTime('revoked_at', 3)->nullable();
            $t->string('revoke_reason', 32)->nullable();
            $t->index(['user_id', 'revoked_at']);
            $t->foreign('user_id')->references('id')->on('users')->cascadeOnDelete();
        });

        Schema::create('refresh_tokens', function (Blueprint $t) {
            $t->string('id', 26)->primary();
            $t->string('session_id', 26);
            $t->char('token_hash', 64)->unique(); // SHA-256
            $t->dateTime('created_at', 3)->useCurrent();
            $t->dateTime('expires_at', 3);
            $t->dateTime('used_at', 3)->nullable();
            $t->foreign('session_id')->references('id')->on('sessions')->cascadeOnDelete();
        });

        Schema::create('email_tokens', function (Blueprint $t) {
            $t->string('id', 26)->primary();
            $t->string('user_id', 26);
            $t->string('type', 20); // VERIFY_EMAIL | RESET_PASSWORD
            $t->char('token_hash', 64)->unique();
            $t->dateTime('expires_at', 3);
            $t->dateTime('used_at', 3)->nullable();
            $t->dateTime('created_at', 3)->useCurrent();
            $t->index(['user_id', 'type']);
            $t->foreign('user_id')->references('id')->on('users')->cascadeOnDelete();
        });

        Schema::create('learning_goals', function (Blueprint $t) {
            $t->string('user_id', 26)->primary();
            $t->string('target_band', 8);
            $t->date('exam_date')->nullable();
            $t->string('current_level', 32)->nullable();
            $t->json('priority_skills');
            $t->unsignedSmallInteger('daily_study_minutes')->nullable();
            $t->boolean('reminder_enabled')->default(false);
            $t->string('reminder_time', 5)->nullable();
            $t->string('reminder_timezone', 64)->default('Asia/Ho_Chi_Minh');
            $t->dateTime('updated_at', 3)->useCurrent();
            $t->foreign('user_id')->references('id')->on('users')->cascadeOnDelete();
        });

        Schema::create('login_history', function (Blueprint $t) {
            $t->string('id', 26)->primary();
            $t->string('user_id', 26);
            $t->string('session_id', 26)->nullable();
            $t->string('device_name', 120);
            $t->string('ip', 45);
            $t->boolean('success');
            $t->dateTime('created_at', 3)->useCurrent();
            $t->index(['user_id', 'created_at']);
            $t->foreign('user_id')->references('id')->on('users')->cascadeOnDelete();
        });

        Schema::create('security_events', function (Blueprint $t) {
            $t->string('id', 26)->primary();
            $t->string('type', 32);
            $t->string('user_id', 26)->nullable();
            $t->string('ip', 45)->nullable();
            $t->json('details')->nullable();
            $t->dateTime('created_at', 3)->useCurrent();
            $t->index(['type', 'created_at']);
        });

        Schema::create('ip_blocks', function (Blueprint $t) {
            $t->string('id', 26)->primary();
            $t->string('cidr', 64);
            $t->string('reason', 500);
            $t->dateTime('expires_at', 3)->nullable();
            $t->string('created_by', 26)->nullable();
            $t->dateTime('created_at', 3)->useCurrent();
        });

        Schema::create('system_settings', function (Blueprint $t) {
            $t->string('key', 64)->primary();
            $t->json('value');
            $t->string('updated_by', 26)->nullable();
            $t->dateTime('updated_at', 3)->useCurrent();
        });

        Schema::create('audit_logs', function (Blueprint $t) {
            $t->string('id', 26)->primary();
            $t->string('actor_id', 26)->nullable();
            $t->string('action', 64);
            $t->string('target_type', 32)->nullable();
            $t->string('target_id', 64)->nullable();
            $t->json('details')->nullable();
            $t->string('ip', 45)->nullable();
            $t->dateTime('created_at', 3)->useCurrent()->index();
        });
    }

    public function down(): void
    {
        foreach (['audit_logs', 'system_settings', 'ip_blocks', 'security_events', 'login_history', 'learning_goals', 'email_tokens', 'refresh_tokens', 'sessions', 'users'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
