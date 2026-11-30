<?php

namespace App\Models;

/** Tệp tải lên. */
class Upload extends BaseModel
{
    protected $table = 'uploads';

    protected $casts = [
        'size' => 'integer',
        'referenced_at' => 'immutable_datetime',
        'created_at' => 'immutable_datetime',
    ];
}
