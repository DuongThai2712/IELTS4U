<?php

namespace App\Services;

use App\Support\ApiError;
use Firebase\JWT\ExpiredException;
use Firebase\JWT\JWT;
use Firebase\JWT\Key;
use Throwable;

/** Access token JWT ký EdDSA (Ed25519), sống 15 phút (docs/02 mục 1.2). */
class TokenService
{
    public const ACCESS_TTL_SECONDS = 900;

    /** @param array{sub:string,sid:string,role:string,ver:int} $c */
    public function sign(array $c): string
    {
        $now = time();

        return JWT::encode([
            'sub' => $c['sub'], 'sid' => $c['sid'], 'role' => $c['role'], 'ver' => $c['ver'],
            'iat' => $now, 'exp' => $now + self::ACCESS_TTL_SECONDS, 'iss' => 'ielts4u', 'aud' => 'ielts4u-web',
        ], config('ielts.jwt_private_key_b64'), 'EdDSA');
    }

    /** @return array{sub:string,sid:string,role:string,ver:int} */
    public function verify(string $token): array
    {
        try {
            $p = (array) JWT::decode($token, new Key(config('ielts.jwt_public_key_b64'), 'EdDSA'));
        } catch (ExpiredException) {
            throw new ApiError(401, 'TOKEN_EXPIRED', 'Phiên làm việc đã hết hạn');
        } catch (Throwable) {
            throw ApiError::unauthenticated();
        }
        if (($p['iss'] ?? null) !== 'ielts4u' || ($p['aud'] ?? null) !== 'ielts4u-web' || ! is_string($p['sub'] ?? null) || ! is_string($p['sid'] ?? null) || ! is_int($p['ver'] ?? null)) {
            throw ApiError::unauthenticated();
        }

        return ['sub' => $p['sub'], 'sid' => $p['sid'], 'role' => (string) $p['role'], 'ver' => $p['ver']];
    }
}
