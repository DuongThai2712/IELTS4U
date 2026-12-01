<?php

namespace App\Models;

/** Bài đăng / diễn đàn. */
class Post extends BaseModel
{
    protected $table = 'posts';

    protected $casts = [
        'publish_at' => 'immutable_datetime',
        'pinned' => 'boolean',
        'comments_locked' => 'boolean',
        'like_count' => 'integer',
        'comment_count' => 'integer',
        'view_count' => 'integer',
        'created_at' => 'immutable_datetime',
        'updated_at' => 'immutable_datetime',
    ];
}
