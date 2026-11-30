<?php

namespace App\Models;

/** Tài khoản người dùng (Module 7). */
class User extends BaseModel
{
    protected $table = 'users';

    protected $casts = [
        'birth_date' => 'immutable_date',
        'email_verified_at' => 'immutable_datetime',
        'locked_until' => 'immutable_datetime',
        'last_active_at' => 'immutable_datetime',
        'created_at' => 'immutable_datetime',
        'updated_at' => 'immutable_datetime',
        'flagged_signup_ip' => 'boolean',
        'token_version' => 'integer',
    ];
}
