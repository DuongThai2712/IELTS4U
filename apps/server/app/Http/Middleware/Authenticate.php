<?php

namespace App\Http\Middleware;

use App\Services\SessionCacheService;
use App\Services\TokenService;
use App\Support\ApiError;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Xác thực access token (Bearer) + kiểm tra phiên còn hiệu lực ở bộ đệm phiên.
 * Tham số tùy chọn: vai trò tối thiểu (auth.api:MODERATOR) — C, M, A trong docs/02 mục 2.
 */
class Authenticate
{
    public const ROLE_RANK = ['USER' => 0, 'CONTRIBUTOR' => 1, 'MODERATOR' => 2, 'ADMIN' => 3];

    public function __construct(private TokenService $tokens, private SessionCacheService $sessions) {}

    public function handle(Request $request, Closure $next, ?string $minRole = null): Response
    {
        $h = (string) $request->header('Authorization');
        if (! str_starts_with($h, 'Bearer ')) {
            throw ApiError::unauthenticated();
        }
        $c = $this->tokens->verify(substr($h, 7));
        $s = $this->sessions->get($c['sid']);
        if (! $s || $s['uid'] !== $c['sub']) {
            throw ApiError::sessionRevoked();
        }
        if ($s['ver'] !== $c['ver']) {
            throw new ApiError(401, 'TOKEN_STALE', 'Quyền của bạn đã thay đổi. Vui lòng tải lại');
        }
        $request->attributes->set('auth', ['id' => $c['sub'], 'sid' => $c['sid'], 'role' => $s['role']]);
        $this->sessions->touch($c['sid'], $c['sub']);
        if ($minRole && self::ROLE_RANK[$s['role']] < self::ROLE_RANK[$minRole]) {
            throw ApiError::forbidden();
        }

        return $next($request);
    }
}
