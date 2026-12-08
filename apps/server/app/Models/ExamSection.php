<?php

namespace App\Models;

/** Kỹ năng của đề. */
class ExamSection extends BaseModel
{
    protected $table = 'exam_sections';

    protected $casts = [
        'duration_minutes' => 'integer',
    ];
}
