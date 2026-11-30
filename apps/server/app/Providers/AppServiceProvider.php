<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;
use RuntimeException;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    /** Kiểm tra cấu hình khi khởi động: thiếu hoặc sai → dừng ngay, không chạy với cấu hình hỏng. */
    public function boot(): void
    {
        $missing = [];
        foreach (['jwt_private_key_b64', 'jwt_public_key_b64', 'password_pepper', 'file_url_secret'] as $k) {
            if (! config("ielts.$k")) {
                $missing[] = strtoupper($k);
            }
        }
        if (strlen((string) config('ielts.password_pepper')) < 32 || strlen((string) config('ielts.file_url_secret')) < 32) {
            $missing[] = 'PASSWORD_PEPPER/FILE_URL_SECRET (tối thiểu 32 ký tự)';
        }
        if ($missing && ! $this->app->runningInConsole()) {
            throw new RuntimeException('Cấu hình môi trường không hợp lệ: '.implode(', ', $missing).'. Chạy `php artisan ielts:keys` để sinh khóa.');
        }
        if (config('ielts.ai_fake') && $this->app->environment('production')) {
            throw new RuntimeException('AI_FAKE không được bật ở production');
        }
    }
}
