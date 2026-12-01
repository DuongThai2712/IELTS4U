<?php

namespace App\Models;

/** Đề thi (Module 1). */
class Exam extends BaseModel
{
    protected $table = 'exams';

    protected $casts = [
        'published_at' => 'immutable_datetime',
        'created_at' => 'immutable_datetime',
        'updated_at' => 'immutable_datetime',
        'rating_sum' => 'integer',
        'rating_count' => 'integer',
        'attempt_count' => 'integer',
    ];
}
