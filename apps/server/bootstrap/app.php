<?php

use App\Http\Middleware\Authenticate;
use App\Http\Middleware\RequestGuard;
use App\Http\Middleware\SecurityHeaders;
use App\Support\ApiError;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        apiPrefix: 'api/v1',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Chỉ tin X-Forwarded-For khi chạy sau proxy được cấu hình (tránh giả IP để né giới hạn).
        if ((int) env('TRUST_PROXY_HOPS', 0) > 0) {
            $middleware->trustProxies(at: ['127.0.0.1', '::1', '10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16']);
        }
        // Không cắt khoảng trắng của mật khẩu và nội dung bài viết.
        $middleware->trimStrings(except: ['password', 'confirm_password', 'new_password', 'writing.*.text', 'content']);
        $middleware->append(SecurityHeaders::class);
        $middleware->prependToGroup('api', RequestGuard::class);
        $middleware->alias(['auth.api' => Authenticate::class]);
        // Không dùng phiên/cookie phía server của Laravel (xác thực bằng JWT + refresh token riêng):
        // nhóm "web" chỉ phục vụ giao diện tĩnh.
        $middleware->web(remove: [
            \Illuminate\Session\Middleware\StartSession::class,
            \Illuminate\View\Middleware\ShareErrorsFromSession::class,
            \Illuminate\Foundation\Http\Middleware\ValidateCsrfToken::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Lỗi trả về theo định dạng docs/02 mục 1.4; lỗi không lường trước không lộ chi tiết.
        $exceptions->render(function (Throwable $e, Request $request) {
            if (! $request->is('api/*')) {
                return null;
            }
            $rid = $request->attributes->get('request_id');
            if ($e instanceof ApiError) {
                return response()->json(['error' => array_filter(['code' => $e->errorCode, 'message' => $e->getMessage(), 'details' => $e->details, 'request_id' => $rid], fn ($v) => $v !== null)], $e->status, $e->headers);
            }
            if ($e instanceof ModelNotFoundException) {
                return response()->json(['error' => ['code' => 'NOT_FOUND', 'message' => 'Không tìm thấy', 'request_id' => $rid]], 404);
            }
            if ($e instanceof HttpExceptionInterface) {
                $s = $e->getStatusCode();
                $code = match ($s) {
                    404 => 'NOT_FOUND', 405 => 'METHOD_NOT_ALLOWED', 413 => 'PAYLOAD_TOO_LARGE', default => 'HTTP_ERROR'
                };
                $msg = match ($s) {
                    404 => 'Không tìm thấy', 405 => 'Phương thức không được hỗ trợ', 413 => 'Dữ liệu gửi lên quá lớn', default => 'Yêu cầu không hợp lệ'
                };

                return response()->json(['error' => ['code' => $code, 'message' => $msg, 'request_id' => $rid]], $s, $e->getHeaders());
            }
            Log::error('Lỗi không lường trước', ['request_id' => $rid, 'exception' => $e]);

            return response()->json(['error' => ['code' => 'INTERNAL', 'message' => 'Đã xảy ra lỗi. Vui lòng thử lại.', 'request_id' => $rid]], 500);
        });
    })->create();
