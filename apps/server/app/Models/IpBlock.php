<?php

namespace App\Models;

/** IP / dải IP bị chặn. */
class IpBlock extends BaseModel
{
    protected $table = 'ip_blocks';

    protected $casts = [
        'expires_at' => 'immutable_datetime',
        'created_at' => 'immutable_datetime',
    ];
}
