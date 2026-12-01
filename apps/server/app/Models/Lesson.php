<?php

namespace App\Models;

/** Bài giảng (video, bài đọc, bài tập, bộ flashcard). */
class Lesson extends BaseModel
{
    protected $table = 'lessons';

    protected $casts = [
        'order' => 'integer',
        'reading_minutes' => 'integer',
        'duration_seconds' => 'integer',
        'attachment_upload_ids' => 'array',
        'exercise' => 'array',
        'updated_at' => 'immutable_datetime',
    ];
}
