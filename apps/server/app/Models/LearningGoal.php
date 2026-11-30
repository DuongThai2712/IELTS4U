<?php

namespace App\Models;

/** Mục tiêu học tập (SCR06, SCR10). */
class LearningGoal extends BaseModel
{
    protected $table = 'learning_goals';

    protected $primaryKey = 'user_id';

    protected $casts = [
        'exam_date' => 'immutable_date',
        'priority_skills' => 'array',
        'reminder_enabled' => 'boolean',
        'updated_at' => 'immutable_datetime',
    ];
}
