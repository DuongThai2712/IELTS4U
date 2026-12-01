<?php

namespace App\Models;

/** Phiên chat A-IELTS. */
class ChatSession extends BaseModel
{
    protected $table = 'chat_sessions';

    protected $casts = [
        'created_at' => 'immutable_datetime',
        'updated_at' => 'immutable_datetime',
    ];
}
