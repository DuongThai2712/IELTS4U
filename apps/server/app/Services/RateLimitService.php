<?php

namespace App\Services;

use App\Support\ApiError;
use Illuminate\Support\Facades\Cache;

/** Giới hạn tần suất cửa sổ cố định trên bộ đệm (docs/02 mục 11.4). */
class RateLimitService
{
    /** Tăng bộ đếm; trả về [count, ttl]. */
    public function hit(string $key, int $windowSeconds): array
    {
        $k = "rl:$key";
        $now = time();
        Cache::add("$k:exp", $now + $windowSeconds, $windowSeconds);
        Cache::add($k, 0, $windowSeconds);
        $count = (int) Cache::increment($k);
        $exp = (int) Cache::get("$k:exp", $now + $windowSeconds);
        if ($exp <= $now) {
            // Cửa sổ cũ đã hết hạn nhưng chưa bị dọn: mở cửa sổ mới.
            Cache::put("$k:exp", $now + $windowSeconds, $windowSeconds);
            Cache::put($k, 1, $windowSeconds);

            return [1, $windowSeconds];
        }

        return [$count, max(1, $exp - $now)];
    }

    /** Ném 429 khi vượt giới hạn. */
    public function consume(string $key, int $limit, int $windowSeconds, ?string $message = null): void
    {
        [$count, $ttl] = $this->hit($key, $windowSeconds);
        if ($count > $limit) {
            throw $message ? ApiError::rateLimited($ttl, $message) : ApiError::rateLimited($ttl);
        }
    }

    public function peek(string $key): int
    {
        $exp = (int) Cache::get("rl:$key:exp", 0);

        return $exp > time() ? (int) Cache::get("rl:$key", 0) : 0;
    }

    public function clear(string $key): void
    {
        Cache::forget("rl:$key");
        Cache::forget("rl:$key:exp");
    }

    /** Thời gian còn lại của một khóa đánh dấu (khóa đăng nhập, chờ gửi lại email). */
    public function flagTtl(string $key): int
    {
        $exp = (int) Cache::get("flag:$key", 0);

        return max(0, $exp - time());
    }

    public function setFlag(string $key, int $seconds): void
    {
        Cache::put("flag:$key", time() + $seconds, $seconds);
    }

    public function clearFlag(string $key): void
    {
        Cache::forget("flag:$key");
    }
}
