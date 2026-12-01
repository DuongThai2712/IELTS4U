<?php

namespace App\Models;

/** Kết quả từng kỹ năng. */
class SkillResult extends BaseModel
{
    protected $table = 'skill_results';

    protected $primaryKey = null; // khóa ghép: thao tác qua query()->where(...)

    protected $casts = [
        'band' => 'float',
        'correct' => 'integer',
        'total' => 'integer',
        'criteria' => 'array',
        'feedback' => 'array',
        'ai_generated' => 'boolean',
        'created_at' => 'immutable_datetime',
    ];
}
