<?php

namespace App\Models;

/** Lượt thích bài đăng / bình luận. */
class Like extends BaseModel
{
    protected $table = 'likes';
    protected $primaryKey = null; // khóa ghép: thao tác qua query()->where(...)

    protected $casts = [
        'created_at' => 'immutable_datetime',
    ];
}
