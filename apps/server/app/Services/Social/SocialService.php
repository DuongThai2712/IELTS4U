<?php

namespace App\Services\Social;

use App\Models\User;
use App\Services\Analytics\Period;
use App\Services\StorageService;
use App\Support\Time;
use Illuminate\Support\Facades\DB;

/**
 * Quan hệ bạn bè, trạng thái online, streak (docs/15 ý 3, 7).
 * - Online = có hoạt động đã đăng nhập (kể cả nhịp "ping" của kết nối realtime) trong 2 phút gần nhất; chỉ bạn bè thấy.
 * - Streak = số ngày liên tiếp (giờ VN) có nộp bài / hoàn thành bài học / ôn flashcard; tính tới hôm nay, hoặc hôm qua nếu hôm nay chưa học.
 */
class SocialService
{
    public const ONLINE_SECONDS = 120;

    public function __construct(private StorageService $storage) {}

    public static function pair(string $x, string $y): array
    {
        return strcmp($x, $y) < 0 ? [$x, $y] : [$y, $x];
    }

    public function areFriends(string $x, string $y): bool
    {
        [$a, $b] = self::pair($x, $y);

        return DB::table('friendships')->where(['user_a' => $a, 'user_b' => $b])->exists();
    }

    /** @return list<string> id bạn bè */
    public function friendIds(string $uid): array
    {
        return DB::table('friendships')->where('user_a', $uid)->pluck('user_b')->merge(DB::table('friendships')->where('user_b', $uid)->pluck('user_a'))->all();
    }

    /** Quan hệ của $me với từng người trong $ids: NONE | REQUEST_SENT | REQUEST_RECEIVED | FRIENDS (kèm request_id). */
    public function relations(string $me, array $ids): array
    {
        $friends = array_flip($this->friendIds($me));
        $sent = DB::table('friend_requests')->where(['from_id' => $me, 'status' => 'PENDING'])->whereIn('to_id', $ids)->pluck('id', 'to_id');
        $got = DB::table('friend_requests')->where(['to_id' => $me, 'status' => 'PENDING'])->whereIn('from_id', $ids)->pluck('id', 'from_id');
        $out = [];
        foreach ($ids as $id) {
            $out[$id] = isset($friends[$id]) ? ['relation' => 'FRIENDS', 'request_id' => null]
                : (isset($sent[$id]) ? ['relation' => 'REQUEST_SENT', 'request_id' => $sent[$id]]
                : (isset($got[$id]) ? ['relation' => 'REQUEST_RECEIVED', 'request_id' => $got[$id]] : ['relation' => 'NONE', 'request_id' => null]));
        }

        return $out;
    }

    public static function isOnline(?\DateTimeInterface $lastActive): bool
    {
        return $lastActive !== null && Time::now()->getTimestamp() - $lastActive->getTimestamp() <= self::ONLINE_SECONDS;
    }

    /** Ghi nhận một ngày học (gọi khi nộp bài, hoàn thành bài học, ôn flashcard). */
    public static function learned(string $uid): void
    {
        DB::table('learning_days')->insertOrIgnore(['user_id' => $uid, 'day' => Period::nowLocal()->format('Y-m-d')]);
    }

    /** @return array<string,int> user_id → streak */
    public function streaks(array $ids): array
    {
        $today = Period::nowLocal()->startOfDay();
        $days = DB::table('learning_days')->whereIn('user_id', $ids)->where('day', '>=', $today->subDays(400)->format('Y-m-d'))->get()->groupBy('user_id')
            ->map(fn ($g) => array_flip($g->pluck('day')->map(fn ($d) => substr((string) $d, 0, 10))->all()));
        $out = [];
        foreach ($ids as $id) {
            $set = $days[$id] ?? [];
            $d = isset($set[$today->format('Y-m-d')]) ? $today : $today->subDay();
            $n = 0;
            while (isset($set[$d->format('Y-m-d')])) {
                $n++;
                $d = $d->subDay();
            }
            $out[$id] = $n;
        }

        return $out;
    }

    public function avatarUrl(?string $key): ?string
    {
        return $key ? $this->storage->signedUrl($key, StorageService::imageMime($key), 3600)['url'] : null;
    }

    public static function name(User|\stdClass|null $u): string
    {
        return $u ? (($u->display_name ?? null) ?: $u->full_name) : 'Người dùng';
    }

    /** Thẻ người dùng tối giản (không có email). */
    public function card(User $u): array
    {
        return ['id' => $u->id, 'name' => self::name($u), 'avatar_url' => $this->avatarUrl($u->avatar_key)];
    }
}
