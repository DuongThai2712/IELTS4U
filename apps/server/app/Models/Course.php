<?php

namespace App\Models;

/** Khóa học. */
class Course extends BaseModel
{
    protected $table = 'courses';

    protected $casts = [
        'learn_points' => 'array',
        'skills' => 'array',
        'published_at' => 'immutable_datetime',
        'enroll_count' => 'integer',
        'rating_sum' => 'integer',
        'rating_count' => 'integer',
        'created_at' => 'immutable_datetime',
        'updated_at' => 'immutable_datetime',
    ];
}
