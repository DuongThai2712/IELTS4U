<?php

namespace App\Models;

/** Thẻ flashcard. */
class Flashcard extends BaseModel
{
    protected $table = 'flashcards';

    protected $casts = [
        'order' => 'integer',
        'synonyms' => 'array',
    ];
}
