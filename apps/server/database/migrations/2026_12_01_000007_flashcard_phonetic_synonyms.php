<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** SCR43: mặt trước có phiên âm · từ loại ("/ˈmɪt.ɪ.ɡeɪt/ · (v.)"), mặt sau có từ đồng nghĩa. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('flashcards', function (Blueprint $t) {
            $t->string('phonetic', 120)->nullable()->after('front');
            $t->json('synonyms')->nullable()->after('example');
        });
    }

    public function down(): void
    {
        Schema::table('flashcards', fn (Blueprint $t) => $t->dropColumn(['phonetic', 'synonyms']));
    }
};
