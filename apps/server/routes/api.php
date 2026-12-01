<?php

use App\Http\Controllers\Api\AdminAttemptsController;
use App\Http\Controllers\Api\AdminReportsController;
use App\Http\Controllers\Api\AdminSecurityController;
use App\Http\Controllers\Api\AnalyticsController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\AdminUsersController;
use App\Http\Controllers\Api\AttemptsController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ChatController;
use App\Http\Controllers\Api\ContributionsController;
use App\Http\Controllers\Api\CoursesAdminController;
use App\Http\Controllers\Api\CoursesController;
use App\Http\Controllers\Api\ExamsController;
use App\Http\Controllers\Api\FriendsController;
use App\Http\Controllers\Api\MeAttemptsController;
use App\Http\Controllers\Api\MeController;
use App\Http\Controllers\Api\MessagesController;
use App\Http\Controllers\Api\ModerationController;
use App\Http\Controllers\Api\NotificationsController;
use App\Http\Controllers\Api\PostsController;
use App\Http\Controllers\Api\HomeController;
use App\Http\Controllers\Api\RealtimeController;
use App\Http\Controllers\Api\SearchController;
use App\Http\Controllers\Api\ReportsController;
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
// Beacon lượt truy cập (Module 5): khách và người đã đăng nhập.
Route::post('analytics/events', [AnalyticsController::class, 'events']);
// Module 6: thông số kết nối realtime (Reverb) cho web.
Route::get('realtime/config', [RealtimeController::class, 'config']);
// Video bài giảng (HLS) theo URL ký 3 giờ gắn với người xem.
Route::get('videos/{id}/hls/{file}', [CoursesController::class, 'hls'])->where('file', '[A-Za-z0-9.]+');

// ── Đã đăng nhập (U) ──
Route::middleware('auth.api')->group(function () {
    Route::post('auth/logout', [AuthController::class, 'logout']);

    Route::prefix('me')->controller(MeController::class)->group(function () {
        Route::get('/', 'show');
        Route::patch('/', 'update');
        Route::put('avatar', 'putAvatar');
        Route::get('goals', 'goals');
        Route::put('goals', 'putGoals');
        Route::get('sessions', 'sessions');
        Route::delete('sessions/{id}', 'revokeOne');
        Route::delete('sessions', 'revokeOthers');
        Route::get('login-history', 'loginHistory');
    });
    Route::get('me/dashboard', [DashboardController::class, 'show']);
    Route::get('me/home', [HomeController::class, 'show']);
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

    // ── Module 2: đóng góp nội dung (Contributor trở lên) ──
    Route::prefix('contributions')->middleware('auth.api:CONTRIBUTOR')->controller(ContributionsController::class)->group(function () {
        Route::get('/', 'index');
        Route::post('/', 'store');
        Route::get('{id}', 'show');
        Route::patch('{id}', 'update');
        Route::post('{id}/submit', 'submit');
        Route::post('{id}/withdraw', 'withdraw');
        Route::post('{id}/revise', 'revise');
        Route::delete('{id}', 'destroy');
    });

    // ── Module 2: diễn đàn / bài đăng (người học) ──
    Route::controller(PostsController::class)->group(function () {
        Route::get('posts', 'index');
        Route::get('posts/tags', 'tags');
        Route::get('posts/{id}', 'show');
        Route::get('posts/{id}/comments', 'comments');
        Route::post('posts/{id}/comments', 'comment');
        Route::get('comments/{id}/replies', 'replies');
        Route::patch('comments/{id}', 'updateComment');
        Route::delete('comments/{id}', 'deleteComment');
        Route::put('{type}/{id}/like', 'like')->where('type', 'posts|comments');
        Route::delete('{type}/{id}/like', 'like')->where('type', 'posts|comments');
    });
    Route::post('reports', [ReportsController::class, 'store']);

    // ── Module 2: khóa học (người học) ──
    Route::controller(CoursesController::class)->group(function () {
        Route::get('courses', 'index');
        Route::get('me/courses', 'mine');
        Route::get('me/flashcards/due', 'due');
        Route::get('courses/{id}', 'show');
        Route::post('courses/{id}/enroll', 'enroll');
        Route::get('courses/{id}/lessons/{lessonId}', 'lesson');
        Route::put('courses/{id}/lessons/{lessonId}/progress', 'progressLesson');
        Route::post('courses/{id}/lessons/{lessonId}/check', 'check');
        Route::post('flashcards/{cardId}/review', 'review');
        Route::get('courses/{id}/reviews', 'reviews');
        Route::put('courses/{id}/reviews/me', 'putReview');
    });

    // DD11 · Tìm kiếm chung (header người học).
    Route::get('search', [SearchController::class, 'search']);

    // ── Module 6: bạn bè, lời mời, nhắn tin, thông báo, realtime ──
    Route::controller(FriendsController::class)->group(function () {
        Route::get('friends', 'index');
        Route::delete('friends/{userId}', 'destroy');
        Route::get('users/search', 'search');
        Route::get('users/{id}/profile', 'profile');
        Route::get('friend-requests', 'requests');
        Route::post('friend-requests', 'send');
        Route::post('friend-requests/{id}/accept', 'accept');
        Route::post('friend-requests/{id}/decline', 'decline');
        Route::delete('friend-requests/{id}', 'cancel');
    });
    Route::controller(MessagesController::class)->group(function () {
        Route::get('conversations', 'index');
        Route::post('conversations', 'open');
        Route::get('conversations/{id}', 'show');
        Route::get('conversations/{id}/messages', 'messages');
        Route::post('conversations/{id}/messages', 'send');
        Route::post('conversations/{id}/read', 'read');
        Route::delete('messages/{id}', 'destroy');
        Route::get('me/badges', 'badges');
    });
    Route::controller(NotificationsController::class)->group(function () {
        Route::get('notifications', 'index');
        Route::post('notifications/read-all', 'readAll');
        Route::post('notifications/{id}/read', 'read');
    });
    Route::post('broadcasting/auth', [RealtimeController::class, 'auth']);
    Route::post('realtime/ping', [RealtimeController::class, 'ping']);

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

// ── Module 5: báo cáo & bài thi đã nộp (Moderator trở lên; xuất Excel, xóa bài, nhật ký: chỉ Admin) ──
Route::middleware('auth.api:MODERATOR')->prefix('admin')->group(function () {
    Route::controller(AdminAttemptsController::class)->prefix('attempts')->group(function () {
        Route::get('/', 'index');
        Route::get('export', 'export')->middleware('auth.api:ADMIN');
        Route::get('{id}', 'show');
        Route::post('{id}/regrade', 'regrade');
        Route::patch('{id}/scores', 'scores');
        Route::delete('{id}', 'destroy')->middleware('auth.api:ADMIN');
    });
    Route::controller(AdminReportsController::class)->group(function () {
        Route::get('overview', 'overview');
        Route::get('search', 'search');
        Route::get('reports/system', 'system');
        Route::get('reports/contributions', 'contributions');
        Route::get('reports/{report}/export', 'export')->where('report', 'overview|system|contributions|audit-logs')->middleware('auth.api:ADMIN');
        Route::get('audit-logs', 'auditLogs')->middleware('auth.api:ADMIN');
        Route::get('audit-logs/{id}', 'auditLog')->middleware('auth.api:ADMIN');
    });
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

// ── Module 2: soạn khóa học (Contributor trở lên; Contributor chỉ khóa của mình) ──
Route::middleware('auth.api:CONTRIBUTOR')->prefix('mod')->controller(CoursesAdminController::class)->group(function () {
    Route::get('courses', 'index');
    Route::post('courses', 'store');
    Route::get('courses/{id}', 'show');
    Route::patch('courses/{id}', 'update');
    Route::delete('courses/{id}', 'destroy');
    Route::post('courses/{id}/submit', 'submit');
    Route::post('courses/{id}/withdraw', 'withdraw');
    Route::post('courses/{id}/publish', 'publish')->middleware('auth.api:ADMIN');
    Route::post('courses/{id}/revise', 'revise');
    Route::put('courses/{id}/order', 'order');
    Route::post('courses/{id}/chapters', 'addChapter');
    Route::patch('chapters/{chapterId}', 'updateChapter');
    Route::delete('chapters/{chapterId}', 'deleteChapter');
    Route::post('chapters/{chapterId}/lessons', 'addLesson');
    Route::get('lessons/{lessonId}', 'showLesson');
    Route::patch('lessons/{lessonId}', 'updateLesson');
    Route::delete('lessons/{lessonId}', 'deleteLesson');
    Route::put('lessons/{lessonId}/cards', 'putCards');
    Route::post('lessons/{lessonId}/cards/import', 'importCards');
    Route::post('videos', 'createVideo');
    Route::get('videos/{id}', 'showVideo');
    Route::put('videos/{id}/chunk', 'chunk');
    Route::delete('videos/{id}', 'deleteVideo');
});

// ── Module 2 + 7: kiểm duyệt, thư viện, bài đăng quản trị, báo cáo vi phạm (Moderator trở lên) ──
Route::middleware('auth.api:MODERATOR')->prefix('mod')->group(function () {
    Route::controller(ModerationController::class)->group(function () {
        Route::get('queue', 'queue');
        Route::get('contents/{id}', 'show');
        Route::post('contents/{id}/approve', 'approve');
        Route::post('contents/{id}/reject', 'reject');
        Route::put('contents/{id}/structured', 'putStructured');
        Route::post('contents/{id}/escalate', 'escalate');
        Route::post('contents/{id}/ai-parse', 'aiParse');
        Route::get('contents/{id}/ai-parse', 'aiParseStatus');
        Route::get('library', 'library');
        Route::post('library/{id}/remove', 'remove');
        Route::post('library/{id}/restore', 'restore');
        Route::put('library/{id}/tags', 'setTags');
        Route::get('tags', 'tags');
        Route::post('tags', 'createTag');
        Route::patch('tags/{id}', 'updateTag');
        Route::delete('tags/{id}', 'deleteTag');
    });
    Route::controller(PostsController::class)->group(function () {
        Route::get('posts', 'modIndex');
        Route::post('posts', 'store');
        Route::get('posts/{id}', 'modShow');
        Route::patch('posts/{id}', 'update');
        Route::post('posts/{id}/pin', 'pin');
        Route::post('posts/{id}/unpin', 'pin');
        Route::post('posts/{id}/lock-comments', 'lockComments');
        Route::delete('posts/{id}', 'destroy');
    });
    Route::controller(ReportsController::class)->group(function () {
        Route::get('reports', 'index');
        Route::get('reports/{type}/{id}', 'show');
        Route::post('reports/{type}/{id}/resolve', 'resolve');
    });
    Route::put('courses/{id}/reviews/{userId}/feature', [CoursesController::class, 'featureReview']);
});
