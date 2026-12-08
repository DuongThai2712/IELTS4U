<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Bản sửa của khóa học đã xuất bản (giống tài liệu, mục 6.1/7.3) và % chuyển mã HLS của video (SCR40). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('courses', function (Blueprint $t) {
            $t->string('revision_of', 26)->nullable()->after('content_id')->index();
        });
        Schema::table('videos', function (Blueprint $t) {
            $t->unsignedTinyInteger('progress')->default(0)->after('status');
        });
        Schema::table('lessons', function (Blueprint $t) {
            $t->string('source_lesson_id', 26)->nullable()->after('chapter_id'); // bài gốc khi sao chép sang bản sửa (giữ tiến độ học)
        });
    }

    public function down(): void
    {
        Schema::table('courses', fn (Blueprint $t) => $t->dropColumn('revision_of'));
        Schema::table('videos', fn (Blueprint $t) => $t->dropColumn('progress'));
        Schema::table('lessons', fn (Blueprint $t) => $t->dropColumn('source_lesson_id'));
    }
};
