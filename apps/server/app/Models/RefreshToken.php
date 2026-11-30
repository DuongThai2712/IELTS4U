<?php

namespace App\Models;

/** Refresh token (chỉ lưu SHA-256). */
class RefreshToken extends BaseModel
{
    protected $table = 'refresh_tokens';

    protected $casts = [
        'created_at' => 'immutable_datetime',
        'expires_at' => 'immutable_datetime',
        'used_at' => 'immutable_datetime',
    ];
}
