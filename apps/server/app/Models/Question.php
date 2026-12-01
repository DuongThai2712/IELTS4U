<?php

namespace App\Models;

/** Câu hỏi. answer_key KHÔNG BAO GIỜ gửi cho học viên trước khi nộp. */
class Question extends BaseModel
{
    protected $table = 'questions';

    protected $casts = [
        'number' => 'integer',
        'options' => 'array',
        'answer_key' => 'array',
        'word_limit' => 'integer',
    ];
}
