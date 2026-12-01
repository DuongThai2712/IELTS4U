<?php

namespace App\Models;

/** Bình luận bài đăng. */
class Comment extends BaseModel
{
    protected $table = 'comments';

    protected $casts = [
        'like_count' => 'integer',
        'reply_count' => 'integer',
        'edited_at' => 'immutable_datetime',
        'deleted_at' => 'immutable_datetime',
        'created_at' => 'immutable_datetime',
    ];
}
