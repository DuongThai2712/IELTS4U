<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Xóa bài thi khỏi lịch sử (SCR33 + MD09): xóa mềm; dữ liệu bài làm xóa cứng sau 30 ngày (giả định A06). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('attempts', function (Blueprint $t) {
            $t->dateTime('deleted_at', 3)->nullable()->after('band_overall');
            $t->index(['user_id', 'deleted_at', 'submitted_at']);
        });
    }

    public function down(): void
    {
        Schema::table('attempts', function (Blueprint $t) {
            $t->dropIndex(['user_id', 'deleted_at', 'submitted_at']);
            $t->dropColumn('deleted_at');
        });
    }
};
