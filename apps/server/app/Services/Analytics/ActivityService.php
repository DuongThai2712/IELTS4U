<?php

namespace App\Services\Analytics;

use App\Support\Crypto;
use App\Support\Time;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Số liệu hoạt động cho báo cáo (định nghĩa đã chốt ở vòng 12):
 * - "Người dùng hoạt động": có ít nhất 1 yêu cầu đã đăng nhập trong ngày (theo giờ VN) → user_activity_days;
 * - "Lượt truy cập": phiên truy cập của một trình duyệt, ngắt khi rảnh quá 30 phút → visits.
 */
class ActivityService
{
    public const VISIT_IDLE_MINUTES = 30;

    /** Gọi khi một phiên đăng nhập có hoạt động; mỗi người mỗi ngày chỉ ghi một lần. */
    public function touchDay(string $userId): void
    {
        $day = Period::nowLocal()->format('Y-m-d');
        if (! Cache::add("actday:$userId:$day", 1, 86400)) {
            return;
        }
        DB::table('user_activity_days')->insertOrIgnore(['user_id' => $userId, 'day' => $day]);
    }

    /** Beacon "PAGE_VIEW": nối vào phiên đang mở của trình duyệt, hoặc mở phiên mới. */
    public function pageViews(string $clientId, int $count): void
    {
        $now = Time::now();
        $open = DB::table('visits')->where('client_id', $clientId)->where('last_seen_at', '>=', Time::db($now->subMinutes(self::VISIT_IDLE_MINUTES)))->orderByDesc('last_seen_at')->first();
        if ($open) {
            DB::table('visits')->where('id', $open->id)->update(['last_seen_at' => Time::db($now), 'page_views' => DB::raw('page_views + '.$count)]);

            return;
        }
        DB::table('visits')->insert(['id' => Crypto::newId(), 'client_id' => $clientId, 'page_views' => $count, 'started_at' => Time::db($now), 'last_seen_at' => Time::db($now)]);
    }
}
