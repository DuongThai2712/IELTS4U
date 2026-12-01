<?php

namespace App\Models;

/** Cấu hình hệ thống. */
class SystemSetting extends BaseModel
{
    protected $table = 'system_settings';

    protected $primaryKey = 'key';

    protected $casts = [
        'value' => 'array',
        'updated_at' => 'immutable_datetime',
    ];
}
