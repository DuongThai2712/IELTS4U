<?php

namespace App\Models;

/** Nhật ký kiểm toán thao tác quản trị. */
class AuditLog extends BaseModel
{
    protected $table = 'audit_logs';

    protected $casts = [
        'details' => 'array',
        'created_at' => 'immutable_datetime',
    ];
}
