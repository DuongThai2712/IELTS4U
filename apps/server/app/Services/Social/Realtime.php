<?php

namespace App\Services\Social;

use App\Events\UserEvent;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Gửi sự kiện realtime qua Laravel Reverb. Máy chủ WebSocket tắt hoặc lỗi không được làm hỏng thao tác chính:
 * chỉ ghi log — web tự hỏi lại máy chủ mỗi 5 giây khi mất kết nối realtime (vòng 25, ý 1).
 */
class Realtime
{
    /** @param string|string[] $userIds */
    public static function push(string|array $userIds, string $type, array $payload): void
    {
        foreach ((array) $userIds as $uid) {
            try {
                broadcast(new UserEvent($uid, $type, $payload));
            } catch (Throwable $e) {
                Log::notice("Realtime $type → $uid lỗi: ".$e->getMessage());
            }
        }
    }
}
