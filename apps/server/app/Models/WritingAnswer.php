<?php

namespace App\Models;

/** Bài viết của từng task (kèm OCR bản viết tay). */
class WritingAnswer extends BaseModel
{
    protected $table = 'writing_answers';

    protected $primaryKey = null; // khóa ghép: thao tác qua query()->where(...)

    protected $casts = [
        'handwriting_upload_ids' => 'array',
        'ocr_confidence' => 'float',
        'updated_at' => 'immutable_datetime',
    ];
}
