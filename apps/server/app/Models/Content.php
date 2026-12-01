<?php

namespace App\Models;

/** Tài liệu đóng góp (Module 2, vòng đời mục 6.1). */
class Content extends BaseModel
{
    protected $table = 'contents';

    protected $casts = [
        'skills' => 'array',
        'attachment_upload_ids' => 'array',
        'structured_content' => 'array',
        'copyright_confirmed' => 'boolean',
        'publish_at' => 'immutable_datetime',
        'submitted_at' => 'immutable_datetime',
        'reviewed_at' => 'immutable_datetime',
        'locked_until' => 'immutable_datetime',
        'usage_count' => 'integer',
        'version' => 'integer',
        'created_at' => 'immutable_datetime',
        'updated_at' => 'immutable_datetime',
    ];
}
