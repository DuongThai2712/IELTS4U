<?php

namespace App\Models;

/** Sự kiện bảo mật (SCR39). */
class SecurityEvent extends BaseModel
{
    protected $table = 'security_events';

    protected $casts = [
        'details' => 'array',
        'created_at' => 'immutable_datetime',
    ];
}
