<?php

namespace App\Models;

/** Lịch ôn SM-2 của một người với một thẻ. */
class FlashcardReview extends BaseModel
{
    protected $table = 'flashcard_reviews';
    protected $primaryKey = null; // khóa ghép: thao tác qua query()->where(...)

    protected $casts = [
        'ease' => 'float',
        'interval_days' => 'integer',
        'repetitions' => 'integer',
        'due_at' => 'immutable_datetime',
        'reviewed_at' => 'immutable_datetime',
    ];
}
