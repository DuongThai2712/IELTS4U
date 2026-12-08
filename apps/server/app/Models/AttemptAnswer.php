<?php

namespace App\Models;

/** Câu trả lời Nghe/Đọc. */
class AttemptAnswer extends BaseModel
{
    protected $table = 'attempt_answers';

    protected $primaryKey = null; // khóa ghép: thao tác qua query()->where(...)

    protected $casts = [
        'value' => 'array',
        'correct' => 'boolean',
        'updated_at' => 'immutable_datetime',
    ];
}
