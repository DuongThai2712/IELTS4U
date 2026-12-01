<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Module 5 — thống kê & báo cáo (docs/14):
 * - attempts.seq: mã bài hiển thị "B-10482" (SCR27), tăng dần từ 10001;
 * - audit_logs: thêm vai trò người thực hiện, kết quả, trình duyệt (Nhật ký hoạt động);
 * - user_activity_days: "người dùng hoạt động" theo ngày (DAU/WAU/MAU);
 * - visits: "lượt truy cập" = phiên truy cập, ngắt khi rảnh quá 30 phút (vòng 12, A09).
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::statement('ALTER TABLE attempts ADD COLUMN seq BIGINT UNSIGNED NOT NULL AUTO_INCREMENT UNIQUE');
        DB::statement('ALTER TABLE attempts AUTO_INCREMENT = 10001');
        // Bài cũ nhận mã theo thứ tự thời gian bắt đầu.
        DB::statement('SET @n := 10000');
        DB::statement('UPDATE attempts SET seq = (@n := @n + 1) ORDER BY started_at, id');
        Schema::table('attempts', function (Blueprint $t) {
            $t->index(['status', 'submitted_at']);
        });

        Schema::table('audit_logs', function (Blueprint $t) {
            $t->string('actor_role', 16)->nullable()->after('actor_id');
            $t->string('result', 8)->default('SUCCESS')->after('target_id'); // SUCCESS | FAILURE
            $t->string('user_agent', 300)->nullable()->after('ip');
            $t->index(['action', 'created_at']);
            $t->index(['actor_id', 'created_at']);
        });

        Schema::create('user_activity_days', function (Blueprint $t) {
            $t->string('user_id', 26);
            $t->date('day'); // ngày theo giờ Việt Nam
            $t->primary(['user_id', 'day']);
            $t->index('day');
        });

        Schema::create('visits', function (Blueprint $t) {
            $t->string('id', 26)->primary();
            $t->char('client_id', 32); // mã ngẫu nhiên do trình duyệt tạo, không chứa thông tin cá nhân
            $t->unsignedInteger('page_views')->default(1);
            $t->dateTime('started_at', 3);
            $t->dateTime('last_seen_at', 3);
            $t->index('started_at');
            $t->index(['client_id', 'last_seen_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('visits');
        Schema::dropIfExists('user_activity_days');
        Schema::table('audit_logs', function (Blueprint $t) {
            $t->dropIndex(['action', 'created_at']);
            $t->dropIndex(['actor_id', 'created_at']);
            $t->dropColumn(['actor_role', 'result', 'user_agent']);
        });
        Schema::table('attempts', function (Blueprint $t) {
            $t->dropIndex(['status', 'submitted_at']);
            $t->dropColumn('seq');
        });
    }
};
