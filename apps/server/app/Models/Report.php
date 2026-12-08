<?php

namespace App\Models;

/** Báo cáo vi phạm. */
class Report extends BaseModel
{
    protected $table = 'reports';

    protected $casts = [
        'resolved_at' => 'immutable_datetime',
        'created_at' => 'immutable_datetime',
    ];
}
