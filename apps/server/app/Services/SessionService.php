<?php

namespace App\Services;

use App\Models\RefreshToken;
use App\Models\Session;
use App\Support\Crypto;
use App\Support\Time;
use Illuminate\Database\Eloquent\Builder;

/** Phiên đăng nhập theo thiết bị, tối đa N thiết bị/tài khoản (docs/02 mục 3.2). */
class SessionService
{
    public const ABSOLUTE_TTL_SECONDS = 90 * 86400; // tuyệt đối 90 ngày

    public function __construct(
        private GeoIpService $geo,
        private SessionCacheService $cache,
        private SettingsService $settings,
        private SecurityEventsService $events,
    ) {}

    /** Điều kiện phiên còn hiệu lực (chưa thu hồi, chưa hết hạn tuyệt đối, chưa quá thời gian không hoạt động). */
    public function active(?string $userId = null): Builder
    {
        $now = Time::now();

        return Session::query()
            ->when($userId, fn ($q) => $q->where('user_id', $userId))
            ->whereNull('revoked_at')
            ->where('absolute_expires_at', '>', Time::db($now))
            ->where('last_active_at', '>', Time::db($now->subSeconds($this->settings->idleSeconds())));
    }

    /**
     * Tạo phiên mới: cùng fingerprint → thay phiên của thiết bị đó; đủ N phiên → đá phiên
     * last_active_at cũ nhất. Trả [session, refreshToken, replaced|null].
     */
    public function create(string $userId, array $device, string $ip): array
    {
        $max = $this->settings->security()['max_sessions_per_user'];
        $active = $this->active($userId)->orderBy('last_active_at')->get();

        $same = $active->where('device_fingerprint', $device['fingerprint']);
        if ($same->isNotEmpty()) {
            $this->revoke($same->pluck('id')->all(), 'NEW_LOGIN_SAME_DEVICE');
        }
        $others = $active->where('device_fingerprint', '!=', $device['fingerprint'])->values();
        $replaced = null;
        if ($others->count() >= $max) {
            $kick = $others->slice(0, $others->count() - $max + 1)->values();
            $this->revoke($kick->pluck('id')->all(), 'NEW_LOGIN');
            $replaced = $kick->last();
            foreach ($kick as $s) {
                $this->events->record('SESSION_REPLACED', $userId, $ip, ['kicked_session' => $s->id, 'device' => $s->device_name, 'new_device' => $device['name']]);
            }
        }

        $now = Time::now();
        $session = [
            'id' => Crypto::newId(), 'user_id' => $userId, 'device_fingerprint' => $device['fingerprint'], 'device_name' => $device['name'],
            'ip' => $ip, 'location' => $this->geo->lookup($ip), 'created_at' => Time::db($now), 'last_active_at' => Time::db($now),
            'absolute_expires_at' => Time::db($now->addSeconds(self::ABSOLUTE_TTL_SECONDS)),
        ];
        Session::query()->insert($session);

        return [(object) $session, $this->issueRefresh($session['id']), $replaced];
    }

    public function issueRefresh(string $sessionId): string
    {
        $token = Crypto::randomToken();
        RefreshToken::query()->insert(['id' => Crypto::newId(), 'session_id' => $sessionId, 'token_hash' => Crypto::sha256($token), 'created_at' => Time::db(), 'expires_at' => Time::db(Time::now()->addSeconds($this->settings->idleSeconds()))]);

        return $token;
    }

    public function revoke(array $sessionIds, string $reason): void
    {
        if (! $sessionIds) {
            return;
        }
        Session::query()->whereIn('id', $sessionIds)->whereNull('revoked_at')->update(['revoked_at' => Time::db(), 'revoke_reason' => $reason]);
        $this->cache->revoked($sessionIds);
    }

    public function revokeAllForUser(string $userId, string $reason, ?string $exceptSid = null): int
    {
        $ids = Session::query()->where('user_id', $userId)->whereNull('revoked_at')->when($exceptSid, fn ($q) => $q->where('id', '!=', $exceptSid))->pluck('id')->all();
        $this->revoke($ids, $reason);

        return count($ids);
    }
}
