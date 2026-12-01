<?php

namespace App\Services;

use App\Services\Analytics\ActivityService;
use App\Services\Social\Realtime;
use App\Services\Social\SocialService;
use App\Models\Session;
use App\Models\User;
use App\Support\Time;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/** Bộ đệm phiên: thu hồi phiên có hiệu lực ngay, không phải chờ access token hết hạn (docs/02 mục 1.2). */
class SessionCacheService
{
    public function __construct(private SettingsService $settings) {}

    /** @return array{uid:string,role:string,ver:int}|null */
    public function get(string $sid): ?array
    {
        $raw = Cache::get("sess:$sid");
        if ($raw === 'revoked') {
            return null;
        }
        if (is_array($raw)) {
            return $raw;
        }
        $s = DB::table('sessions as s')->join('users as u', 'u.id', '=', 's.user_id')->where('s.id', $sid)
            ->first(['s.user_id', 's.revoked_at', 's.absolute_expires_at', 's.last_active_at', 'u.role', 'u.token_version', 'u.status']);
        $now = time();
        if (! $s || $s->revoked_at || strtotime($s->absolute_expires_at.' UTC') < $now || strtotime($s->last_active_at.' UTC') + $this->settings->idleSeconds() < $now || $s->status === 'LOCKED') {
            Cache::put("sess:$sid", 'revoked', 900);

            return null;
        }
        $v = ['uid' => $s->user_id, 'role' => $s->role, 'ver' => (int) $s->token_version];
        Cache::put("sess:$sid", $v, 900);

        return $v;
    }

    public function revoked(array $sids): void
    {
        foreach ($sids as $sid) {
            Cache::put("sess:$sid", 'revoked', 900);
        }
    }

    /** Sau khi đổi role/khóa tài khoản: xóa bộ đệm của mọi phiên người đó. */
    public function invalidateUser(string $userId): void
    {
        foreach (Session::query()->where('user_id', $userId)->whereNull('revoked_at')->pluck('id') as $sid) {
            Cache::forget("sess:$sid");
        }
    }

    /** Cập nhật last_active_at tối đa 1 lần/phút. */
    public function touch(string $sid, string $uid): void
    {
        if (! Cache::add("act:$sid", 1, 60)) {
            return;
        }
        $now = Time::db();
        $before = User::query()->where('id', $uid)->value('last_active_at');
        Session::query()->where('id', $sid)->update(['last_active_at' => $now]);
        User::query()->where('id', $uid)->update(['last_active_at' => $now]);
        // Module 6: vừa chuyển từ offline sang online → báo cho bạn bè (presence.changed).
        if (! SocialService::isOnline($before ? \Carbon\CarbonImmutable::parse($before, 'UTC') : null)) {
            $friends = app(SocialService::class)->friendIds($uid);
            if ($friends) {
                Realtime::push($friends, 'presence.changed', ['user_id' => $uid, 'online' => true]);
            }
        }
        app(ActivityService::class)->touchDay($uid);
    }
}
