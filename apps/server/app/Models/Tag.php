<?php

namespace App\Models;

/** Nhãn nội dung. */
class Tag extends BaseModel
{
    protected $table = 'tags';

    protected $casts = [
        'created_at' => 'immutable_datetime',
    ];
}
