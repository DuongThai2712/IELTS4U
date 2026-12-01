<?php

namespace App\Services\Social;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Throwable;

/**
 * Nhắc học (STUDY_REMINDER — docs/15 ý 12): thông báo trong ứng dụng vào giờ đã đặt ở "Mục tiêu học tập",
 * chỉ khi hôm đó người học chưa có ngày học (learning_days), mỗi ngày tối đa một lần. Chạy mỗi phút.
 */
class StudyReminder
{
    public function run(?CarbonImmutable $now = null): int
    {
        $now ??= CarbonImmutable::now('UTC');
        $sent = 0;
        $goals = DB::table('learning_goals as g')->join('users as u', 'u.id', '=', 'g.user_id')->where('g.reminder_enabled', true)->whereNotNull('g.reminder_time')
            ->where('u.status', 'ACTIVE')->get(['g.user_id', 'g.reminder_time', 'g.reminder_timezone', 'g.reminded_on']);
        foreach ($goals as $g) {
            try {
                $local = $now->setTimezone($g->reminder_timezone ?: 'Asia/Ho_Chi_Minh');
            } catch (Throwable) {
                $local = $now->setTimezone('Asia/Ho_Chi_Minh');
            }
            $day = $local->format('Y-m-d');
            // Trong 30 phút kể từ giờ nhắc (phòng khi lịch chạy trễ) và hôm nay chưa nhắc.
            $at = CarbonImmutable::createFromFormat('Y-m-d H:i', "$day {$g->reminder_time}", $local->getTimezone());
            if (! $at || $local < $at || $local->getTimestamp() - $at->getTimestamp() > 1800 || (string) $g->reminded_on === $day) {
                continue;
            }
            DB::table('learning_goals')->where('user_id', $g->user_id)->update(['reminded_on' => $day]);
            if (DB::table('learning_days')->where(['user_id' => $g->user_id, 'day' => $day])->exists()) {
                continue;
            }
            NotificationService::notify($g->user_id, 'STUDY_REMINDER', 'Đã đến giờ học hôm nay! Làm một bài thi thử hoặc ôn flashcard để giữ streak nhé.', '/thi-thu/');
            $sent++;
        }

        return $sent;
    }
}
