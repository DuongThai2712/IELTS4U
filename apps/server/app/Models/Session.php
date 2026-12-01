<?php

namespace App\Models;

/** Phiên đăng nhập theo thiết bị. */
class Session extends BaseModel
{
    protected $table = 'sessions';

    protected $casts = [
        'created_at' => 'immutable_datetime',
        'last_active_at' => 'immutable_datetime',
        'absolute_expires_at' => 'immutable_datetime',
        'revoked_at' => 'immutable_datetime',
    ];
}
