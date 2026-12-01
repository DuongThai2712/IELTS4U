<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** SCR41 "Chủ đề nổi bật": hashtag (#WritingTask2…) tách từ nội dung bài đăng. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('posts', function (Blueprint $t) {
            $t->json('hashtags')->nullable()->after('body_html');
        });
    }

    public function down(): void
    {
        Schema::table('posts', fn (Blueprint $t) => $t->dropColumn('hashtags'));
    }
};
