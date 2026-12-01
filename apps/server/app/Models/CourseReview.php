<?php

namespace App\Models;

/** Đánh giá khóa học. */
class CourseReview extends BaseModel
{
    protected $table = 'course_reviews';
    protected $primaryKey = null; // khóa ghép: thao tác qua query()->where(...)

    protected $casts = [
        'stars' => 'integer',
        'featured' => 'boolean',
        'created_at' => 'immutable_datetime',
        'updated_at' => 'immutable_datetime',
    ];
}
