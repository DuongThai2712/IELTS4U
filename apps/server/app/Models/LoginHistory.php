<?php

namespace App\Models;

/** Lịch sử đăng nhập. */
class LoginHistory extends BaseModel
{
    protected $table = 'login_history';

    protected $casts = [
        'success' => 'boolean',
        'created_at' => 'immutable_datetime',
    ];
}
