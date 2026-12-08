<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Lớp Model chung (tầng Data Access của MVC): khóa chuỗi (ULID), thời điểm lưu UTC có mili giây,
 * không dùng created_at/updated_at tự động của Laravel (các bảng tự quản lý cột thời gian).
 */
abstract class BaseModel extends Model
{
    public $incrementing = false;

    public $timestamps = false;

    protected $keyType = 'string';

    protected $guarded = [];

    protected $dateFormat = 'Y-m-d H:i:s.v';
}
