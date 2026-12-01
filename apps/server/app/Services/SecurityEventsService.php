<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\SecurityEvent;
use App\Models\User;
use App\Support\Crypto;
use App\Support\Time;

/** Nhật ký sự kiện bảo mật (SCR39) và nhật ký kiểm toán thao tác quản trị. */
class SecurityEventsService
{
    public function record(string $type, ?string $userId = null, ?string $ip = null, ?array $details = null): void
    {
        SecurityEvent::query()->insert(['id' => Crypto::newId(), 'type' => $type, 'user_id' => $userId, 'ip' => $ip, 'details' => $details === null ? null : json_encode($details), 'created_at' => Time::db()]);
    }

    /**
     * Nhật ký kiểm toán (chỉ ghi thêm). Vai trò người thực hiện lấy theo tài khoản lúc ghi; trình duyệt lấy từ yêu cầu hiện tại.
     * $details['target_label'] là chữ hiển thị ở cột "Đối tượng"; ['before'/'after'] là giá trị trước/sau.
     */
    public function audit(string $action, ?string $actorId = null, ?string $targetType = null, ?string $targetId = null, ?array $details = null, ?string $ip = null, string $result = 'SUCCESS', ?string $role = null): void
    {
        $role ??= $actorId ? User::query()->where('id', $actorId)->value('role') : null;
        $ua = app()->bound('request') ? mb_substr((string) request()->userAgent(), 0, 300) : null;
        AuditLog::query()->insert(['id' => Crypto::newId(), 'actor_id' => $actorId, 'actor_role' => $role, 'action' => $action, 'target_type' => $targetType, 'target_id' => $targetId,
            'result' => $result, 'details' => $details === null ? null : json_encode($details, JSON_UNESCAPED_UNICODE), 'ip' => $ip, 'user_agent' => $ua ?: null, 'created_at' => Time::db()]);
    }
}
