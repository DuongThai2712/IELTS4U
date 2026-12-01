<?php

namespace App\Models;

/** Đăng ký học. */
class Enrollment extends BaseModel
{
    protected $table = 'enrollments';
    protected $primaryKey = null; // khóa ghép: thao tác qua query()->where(...)

    protected $casts = [
        'created_at' => 'immutable_datetime',
        'last_lesson_at' => 'immutable_datetime',
    ];
}
