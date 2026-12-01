<?php

namespace App\Models;

/** Lịch sử duyệt của tài liệu. */
class ContentEvent extends BaseModel
{
    protected $table = 'content_events';

    protected $casts = [
        'details' => 'array',
        'created_at' => 'immutable_datetime',
    ];
}
