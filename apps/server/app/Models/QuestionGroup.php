<?php

namespace App\Models;

/** Nhóm câu hỏi cùng yêu cầu. */
class QuestionGroup extends BaseModel
{
    protected $table = 'question_groups';

    protected $casts = [
        'order' => 'integer',
        'options' => 'array',
    ];
}
