<?php

namespace App\Models;

/** Chương của khóa học. */
class Chapter extends BaseModel
{
    protected $table = 'chapters';

    protected $casts = [
        'order' => 'integer',
    ];
}
