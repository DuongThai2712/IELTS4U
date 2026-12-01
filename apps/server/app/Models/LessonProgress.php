<?php

namespace App\Models;

/** Tiến độ bài giảng. */
class LessonProgress extends BaseModel
{
    protected $table = 'lesson_progress';
    protected $primaryKey = null; // khóa ghép: thao tác qua query()->where(...)

    protected $casts = [
        'completed_at' => 'immutable_datetime',
        'position_seconds' => 'integer',
        'updated_at' => 'immutable_datetime',
    ];
}
