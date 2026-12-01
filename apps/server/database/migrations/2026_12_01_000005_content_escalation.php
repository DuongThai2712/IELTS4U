<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** SCR38: Moderator soạn lại cấu trúc đề của Contributor rồi "Gửi Admin duyệt" — từ đó chỉ Admin duyệt/từ chối. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('contents', function (Blueprint $t) {
            $t->string('escalated_by', 26)->nullable()->after('reviewed_by');
        });
    }

    public function down(): void
    {
        Schema::table('contents', fn (Blueprint $t) => $t->dropColumn('escalated_by'));
    }
};
