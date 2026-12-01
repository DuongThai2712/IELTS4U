<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;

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
        'deleted_at' => 'immutable_datetime',
    ];

    /** Bài đã bị người học xóa (xóa mềm) không còn xuất hiện ở bất kỳ truy vấn nào; việc dọn dữ liệu dùng withTrashedAttempts(). */
    protected static function booted(): void
    {
        static::addGlobalScope('not_deleted', fn (Builder $q) => $q->whereNull('attempts.deleted_at'));
    }

    public static function withTrashedAttempts(): Builder
    {
        return static::query()->withoutGlobalScope('not_deleted');
    }
}
