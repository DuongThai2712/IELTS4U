<?php

namespace App\Console\Commands;

use Database\Seeders\IeltsContentSeeder;
use Illuminate\Console\Command;

/**
 * Bổ sung dữ liệu IELTS thực tế: khóa học, bài đăng diễn đàn, đề thi thử.
 * Chạy lại nhiều lần an toàn (id cố định, xóa-tạo lại phần con).
 */
class SeedIeltsContent extends Command
{
    protected $signature = 'ielts:seed-ielts';

    protected $description = 'Seed nội dung IELTS: khóa học, diễn đàn, đề thi (Reading/Writing/Speaking/Listening/Full Test)';

    public function handle(IeltsContentSeeder $seeder): int
    {
        if (app()->environment('production')) {
            $this->error('Không chạy lệnh này ở production.');

            return self::FAILURE;
        }
        $seeder->run($this->output);
        $this->info('Đã bổ sung dữ liệu IELTS (khóa học, diễn đàn, đề thi).');

        return self::SUCCESS;
    }
}
