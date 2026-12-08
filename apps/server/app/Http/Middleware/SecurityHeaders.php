<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Header bảo mật. API: CSP chặn mọi thứ (chỉ trả JSON). Trang web tĩnh: CSP chỉ cho tài nguyên cùng nguồn
 * (thay cho phần header trước đây do máy chủ Next.js thêm).
 */
class SecurityHeaders
{
    public function handle(Request $request, Closure $next): Response
    {
        $res = $next($request);
        $h = $res->headers;
        $h->set('X-Content-Type-Options', 'nosniff');
        $h->set('Referrer-Policy', 'strict-origin-when-cross-origin');
        $h->set('X-Frame-Options', 'DENY');
        $h->set('Cross-Origin-Opener-Policy', 'same-origin');
        $h->remove('X-Powered-By');
        if (app()->environment('production')) {
            $h->set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
        }
        if (! $h->has('Content-Security-Policy')) {
            $api = str_starts_with($request->path(), 'api/');
            $ws = self::realtimeOrigin($request);
            $h->set('Content-Security-Policy', $api
                ? "default-src 'none'; frame-ancestors 'none'"
                : "default-src 'self'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self' data:; connect-src 'self'".$ws."; frame-src https://challenges.cloudflare.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'");
        }

        return $res;
    }

    /** Cho trình duyệt nối WebSocket tới Reverb (cổng khác nên 'self' không bao gồm). */
    private static function realtimeOrigin(Request $request): string
    {
        if (config('broadcasting.default') !== 'reverb') {
            return '';
        }
        $b = config('broadcasting.connections.reverb.browser');
        $host = $b['host'] ?: $request->getHost();
        if ($host === $request->getHost() && $b['port'] === $request->getPort()) {
            return ''; // Đã qua proxy cùng nguồn (infra/nginx.conf): 'self' bao gồm wss.
        }

        return ' '.($b['scheme'] === 'https' ? 'wss' : 'ws')."://$host:{$b['port']}";
    }
}
