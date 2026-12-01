<?php

namespace App\Http\Middleware;

use App\Services\IpBlockService;
use App\Services\RateLimitService;
use App\Support\Crypto;
use App\Support\Ip;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Gắn request_id, chặn IP bị cấm, giới hạn toàn cục 300 request/phút/IP (docs/02 mục 11.4). */
class RequestGuard
{
    public function __construct(private IpBlockService $blocks, private RateLimitService $rl) {}

    public function handle(Request $request, Closure $next): Response
    {
        $id = Crypto::newId();
        $request->attributes->set('request_id', $id);
        $ip = $request->ip() ?? '0.0.0.0';
        if ($this->blocks->isBlocked($ip)) {
            return response()->json(['error' => ['code' => 'IP_BLOCKED', 'message' => 'Truy cập bị từ chối', 'request_id' => $id]], 403, ['X-Request-Id' => $id]);
        }
        [$count, $ttl] = $this->rl->hit('g:'.Ip::bucket($ip), 60);
        if ($count > 300) {
            return response()->json(['error' => ['code' => 'RATE_LIMITED', 'message' => 'Bạn đã yêu cầu quá nhiều lần. Vui lòng thử lại sau!', 'details' => ['retry_after_seconds' => $ttl], 'request_id' => $id]], 429, ['Retry-After' => (string) $ttl, 'X-Request-Id' => $id]);
        }
        $res = $next($request);
        $res->headers->set('X-Request-Id', $id);

        return $res;
    }
}
