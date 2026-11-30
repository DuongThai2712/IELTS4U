<?php

namespace App\Models;

/** Lượt làm bài. */
class Attempt extends BaseModel
{
    protected $table = 'attempts';

    protected $casts = [
        'part_ids' => 'array',
        'finished_skills' => 'array',
        'time_limit_minutes' => 'integer',
        'client_seq' => 'integer',
        'started_at' => 'immutable_datetime',
        'deadline_at' => 'immutable_datetime',
        'submitted_at' => 'immutable_datetime',
        'band_overall' => 'float',
    ];
}
