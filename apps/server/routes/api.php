<?php

use App\Http\Controllers\Api\AdminSecurityController;
use App\Http\Controllers\Api\AdminUsersController;
use App\Http\Controllers\Api\AttemptsController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ChatController;
use App\Http\Controllers\Api\ExamsController;
use App\Http\Controllers\Api\MeAttemptsController;
use App\Http\Controllers\Api\MeController;
use App\Http\Controllers\Api\UploadsController;
use Illuminate\Support\Facades\Route;

/*
 * API /api/v1 (docs/02). Mặc định mọi endpoint yêu cầu đăng nhập (auth.api);
 * nhóm "khách" chỉ gồm các endpoint đăng ký / đăng nhập / quên mật khẩu và tải tệp theo URL ký.
 */

// ── Khách (G) ──
Route::prefix('auth')->controller(AuthController::class)->group(function () {
    Route::post('register', 'register');
    Route::post('register/change-email', 'changeEmail');
    Route::post('verify-email/resend', 'resend');
    Route::post('verify-email', 'verify');
    Route::post('login', 'login');
    Route::post('refresh', 'refresh');
    Route::post('password/forgot', 'forgot');
    Route::get('password/reset/validate', 'validateReset');
    Route::post('password/reset', 'reset');
});
// Phục vụ tệp theo URL ký (driver local): chữ ký chính là quyền truy cập.
Route::get('files/raw', [UploadsController::class, 'raw']);

// ── Đã đăng nhập (U) ──
Route::middleware('auth.api')->group(function () {
    Route::post('auth/logout', [AuthController::class, 'logout']);

    Route::prefix('me')->controller(MeController::class)->group(function () {
        Route::get('/', 'show');
        Route::patch('/', 'update');
        Route::get('goals', 'goals');
        Route::put('goals', 'putGoals');
        Route::get('sessions', 'sessions');
        Route::delete('sessions/{id}', 'revokeOne');
        Route::delete('sessions', 'revokeOthers');
        Route::get('login-history', 'loginHistory');
    });
    Route::get('me/attempts', [MeAttemptsController::class, 'index']);
    Route::delete('me/attempts/{id}', [MeAttemptsController::class, 'destroy']);

    Route::post('uploads', [UploadsController::class, 'store']);
    Route::get('files/{id}/url', [UploadsController::class, 'url']);

    Route::prefix('exams')->controller(ExamsController::class)->group(function () {
        Route::get('/', 'index');
        Route::get('{id}', 'show');
        Route::put('{id}/reviews/me', 'review');
        Route::get('{id}/reviews', 'reviews');
    });

    Route::prefix('attempts')->controller(AttemptsController::class)->group(function () {
        Route::post('/', 'start');
        Route::get('/', 'mine');
        Route::get('{id}', 'show');
        Route::patch('{id}/answers', 'save');
        Route::post('{id}/sections/{skill}/finish', 'finish');
        Route::post('{id}/writing/{taskId}/handwriting', 'handwriting');
        Route::get('{id}/writing/{taskId}/handwriting', 'ocrStatus');
        Route::put('{id}/speaking/{questionId}/recording', 'recording');
        Route::post('{id}/submit', 'submit');
        Route::delete('{id}', 'cancel');
        Route::get('{id}/result', 'result');
    });

    Route::prefix('ai/chat/sessions')->controller(ChatController::class)->group(function () {
        Route::post('/', 'create');
        Route::get('/', 'index');
        Route::get('{id}/messages', 'messages');
        Route::delete('{id}', 'destroy');
        Route::post('{id}/messages', 'send');
    });
});

// ── Quản trị: Moderator trở lên (M) ──
Route::middleware('auth.api:MODERATOR')->prefix('admin/users')->controller(AdminUsersController::class)->group(function () {
    Route::get('/', 'index');
    Route::get('export', 'export')->middleware('auth.api:ADMIN');
    Route::get('{id}', 'show');
    Route::patch('{id}/role', 'role');
    Route::post('{id}/lock', 'lock')->middleware('auth.api:ADMIN');
    Route::post('{id}/unlock', 'unlock')->middleware('auth.api:ADMIN');
    Route::delete('{id}/sessions', 'revokeAll')->middleware('auth.api:ADMIN');
});

// ── Quản trị: chỉ Admin (A) ──
Route::middleware('auth.api:ADMIN')->prefix('admin')->controller(AdminSecurityController::class)->group(function () {
    Route::get('security/summary', 'summary');
    Route::get('security/ip-signups', 'ipSignups');
    Route::get('security/events', 'events');
    Route::get('security/ip-blocks', 'blocks');
    Route::post('security/ip-blocks', 'block');
    Route::delete('security/ip-blocks/{id}', 'unblock');
    Route::get('settings/security', 'getSettings');
    Route::put('settings/security', 'putSettings');
});
