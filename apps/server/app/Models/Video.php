<?php

namespace App\Models;

/** Video bài giảng (HLS). */
class Video extends BaseModel
{
    protected $table = 'videos';

    protected $casts = [
        'size' => 'integer',
        'progress' => 'integer',
        'received' => 'integer',
        'duration_seconds' => 'integer',
        'created_at' => 'immutable_datetime',
    ];
}
