<?php

namespace App\Models;

/** Đánh giá đề (SCR37b). */
class ExamReview extends BaseModel
{
    protected $table = 'exam_reviews';

    protected $primaryKey = null; // khóa ghép: thao tác qua query()->where(...)

    protected $casts = [
        'stars' => 'integer',
        'created_at' => 'immutable_datetime',
        'updated_at' => 'immutable_datetime',
    ];
}
