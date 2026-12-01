<?php

namespace App\Models;

/** Job AI (OCR, STT, chấm Writing/Speaking). */
class AiJob extends BaseModel
{
    protected $table = 'ai_jobs';

    protected $casts = [
        'tries' => 'integer',
        'output' => 'array',
        'usage' => 'array',
        'created_at' => 'immutable_datetime',
        'finished_at' => 'immutable_datetime',
    ];
}
