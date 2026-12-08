<?php

use App\Services\Exams\AttemptsService;
use App\Services\UploadsService;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schedule;

/*
 * Việc định kỳ (chạy bằng `php artisan schedule:work` hoặc cron `* * * * * php artisan schedule:run`):
 * - tự nộp bài khi hết giờ (mỗi 30 giây; submitted_by = TIMER),
 * - dọn tệp tải lên không dùng tới sau 24 giờ (mỗi giờ),
 * - xóa cứng dữ liệu bài làm đã bị người học xóa quá 30 ngày (mỗi ngày).
 */
Schedule::call(fn () => app(AttemptsService::class)->sweepExpired())->name('sweep-expired-attempts')->everyThirtySeconds()->withoutOverlapping();
Schedule::call(fn () => Log::info('Đã xóa '.app(UploadsService::class)->cleanup().' tệp không dùng'))->name('cleanup-uploads')->hourly()->withoutOverlapping();
Schedule::call(fn () => app(AttemptsService::class)->purgeDeleted())->name('purge-deleted-attempts')->daily()->withoutOverlapping();
// Module 6: nhắc học vào giờ người học đã đặt (chỉ khi hôm đó chưa học).
Schedule::call(fn () => app(\App\Services\Social\StudyReminder::class)->run())->name('study-reminder')->everyMinute()->withoutOverlapping();
