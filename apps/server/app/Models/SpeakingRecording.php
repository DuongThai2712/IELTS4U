<?php

namespace App\Models;

/** Bản ghi âm từng câu Speaking. */
class SpeakingRecording extends BaseModel
{
    protected $table = 'speaking_recordings';

    protected $primaryKey = null; // khóa ghép: thao tác qua query()->where(...)

    protected $casts = [
        'duration_ms' => 'integer',
        'words' => 'array',
        'updated_at' => 'immutable_datetime',
    ];
}
