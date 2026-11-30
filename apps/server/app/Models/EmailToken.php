<?php

namespace App\Models;

/** Token xác thực email / đặt lại mật khẩu (chỉ lưu SHA-256). */
class EmailToken extends BaseModel
{
    protected $table = 'email_tokens';

    protected $casts = [
        'created_at' => 'immutable_datetime',
        'expires_at' => 'immutable_datetime',
        'used_at' => 'immutable_datetime',
    ];
}
