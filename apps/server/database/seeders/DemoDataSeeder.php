<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Artisan;

/** Bộ dữ liệu mẫu dev xuyên suốt module; không chạy ở production. */
class DemoDataSeeder extends Seeder
{
    public function run(): void
    {
        if (app()->environment('production')) {
            return;
        }
        Artisan::call('ielts:seed-demo');
    }
}
