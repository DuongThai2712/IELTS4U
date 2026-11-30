<?php

namespace App\Models;

/** Part (L/S), passage (R) hoặc task (W). */
class ExamPart extends BaseModel
{
    protected $table = 'exam_parts';

    protected $casts = [
        'order' => 'integer',
        'stimulus' => 'array',
        'timing' => 'array',
    ];
}
