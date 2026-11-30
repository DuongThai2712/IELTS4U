<?php

namespace App\Services;

use App\Models\SystemSetting;
use App\Support\Time;
use Illuminate\Support\Facades\Cache;

/** Cấu hình bảo mật chỉnh được ở /admin/settings/security (docs/02 mục 3.7, SCR39). */
class SettingsService
{
    public const DEFAULT_SECURITY = [
        'max_sessions_per_user' => 3,
        'session_idle_days' => 30, // SCR39 "Hết hạn khi không hoạt động"
        'login_max_failures' => 5,
        'login_lock_minutes' => 15,
        'signup_per_ip' => ['window_minutes' => 60, 'captcha_after' => 3, 'block_after' => 10],
    ];

    public const RULES = [
        'max_sessions_per_user' => 'required|integer|min:1|max:10',
        'session_idle_days' => 'sometimes|integer|min:1|max:90',
        'login_max_failures' => 'required|integer|min:3|max:20',
        'login_lock_minutes' => 'required|integer|min:1|max:1440',
        'signup_per_ip' => 'required|array',
        'signup_per_ip.window_minutes' => 'required|integer|min:5|max:1440',
        'signup_per_ip.captcha_after' => 'required|integer|min:1|max:100',
        'signup_per_ip.block_after' => 'required|integer|min:2|max:1000',
    ];

    public function security(): array
    {
        return Cache::remember('settings:security', 30, function () {
            $row = SystemSetting::query()->where('key', 'security')->first();
            $v = $row?->value;
            if (! is_array($v) || ! isset($v['max_sessions_per_user'], $v['signup_per_ip']['block_after'])) {
                return self::DEFAULT_SECURITY;
            }
            $v['session_idle_days'] ??= 30;

            return $v;
        });
    }

    public function setSecurity(array $value, string $actorId): void
    {
        SystemSetting::query()->updateOrInsert(['key' => 'security'], ['value' => json_encode($value), 'updated_by' => $actorId, 'updated_at' => Time::db()]);
        Cache::forget('settings:security');
    }

    public function idleSeconds(): int
    {
        return $this->security()['session_idle_days'] * 86400;
    }
}
