<?php

namespace App\Models;

/** Tin nhắn chat A-IELTS. */
class ChatMessage extends BaseModel
{
    protected $table = 'chat_messages';

    protected $casts = [
        'attachments' => 'array',
        'usage' => 'array',
        'created_at' => 'immutable_datetime',
    ];
}
