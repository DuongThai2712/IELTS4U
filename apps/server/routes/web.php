<?php

use App\Http\Controllers\WebAppController;
use Illuminate\Support\Facades\Route;

// Giao diện web (bản xuất tĩnh của apps/web) cho mọi đường dẫn không thuộc /api/v1.
Route::get('/', WebAppController::class);
Route::fallback(WebAppController::class);
