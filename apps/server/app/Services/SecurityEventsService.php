<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\SecurityEvent;
use App\Support\Crypto;
use App\Support\Time;

/** Nhật ký sự kiện bảo mật (SCR39) và nhật ký kiểm toán thao tác quản trị. */
class SecurityEventsService
{
    public function record(string $type, ?string $userId = null, ?string $ip = null, ?array $details = null): void
    {
        SecurityEvent::query()->insert(['id' => Crypto::newId(), 'type' => $type, 'user_id' => $userId, 'ip' => $ip, 'details' => $details === null ? null : json_encode($details), 'created_at' => Time::db()]);
    }

    public function audit(string $action, ?string $actorId = null, ?string $targetType = null, ?string $targetId = null, ?array $details = null, ?string $ip = null): void
    {
        AuditLog::query()->insert(['id' => Crypto::newId(), 'actor_id' => $actorId, 'action' => $action, 'target_type' => $targetType, 'target_id' => $targetId, 'details' => $details === null ? null : json_encode($details), 'ip' => $ip, 'created_at' => Time::db()]);
    }
}
