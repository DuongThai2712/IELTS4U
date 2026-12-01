<?php

namespace App\Models;

/** Bài đăng / diễn đàn. */
class Post extends BaseModel
{
    protected $table = 'posts';

    protected $casts = [
        'publish_at' => 'immutable_datetime',
        'hashtags' => 'array',
        'pinned' => 'boolean',
        'comments_locked' => 'boolean',
        'like_count' => 'integer',
        'comment_count' => 'integer',
        'view_count' => 'integer',
        'created_at' => 'immutable_datetime',
        'updated_at' => 'immutable_datetime',
    ];

    /** Hashtag trong nội dung: #WritingTask2, #TừVựng… (tối đa 10, không phân biệt hoa thường khi trùng). */
    public static function hashtagsOf(?string $markdown): array
    {
        preg_match_all('/(?<![\p{L}\p{N}_&#\/])#([\p{L}\p{N}_]{2,30})/u', (string) $markdown, $m);
        $out = [];
        foreach ($m[1] as $tag) {
            $out[mb_strtolower($tag)] ??= $tag;
        }

        return array_slice(array_values($out), 0, 10);
    }

    protected static function booted(): void
    {
        static::saving(function (Post $p) {
            if ($p->isDirty('body_markdown') || $p->hashtags === null) {
                $p->hashtags = self::hashtagsOf($p->body_markdown);
            }
        });
    }
}
