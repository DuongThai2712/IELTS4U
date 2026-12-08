<?php

namespace App\Support;

use Illuminate\Support\Str;

/** Sinh mã định danh, token ngẫu nhiên và băm (docs/02 mục 11). */
final class Crypto
{
    private const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // bỏ I, O, 0, 1 dễ nhầm

    public static function newId(): string
    {
        return (string) Str::ulid();
    }

    /** Token ngẫu nhiên 256-bit, dạng base64url. */
    public static function randomToken(): string
    {
        return self::b64url(random_bytes(32));
    }

    public static function sha256(string $s): string
    {
        return hash('sha256', $s);
    }

    public static function b64url(string $bin): string
    {
        return rtrim(strtr(base64_encode($bin), '+/', '-_'), '=');
    }

    public static function randomUserCode(int $len = 6): string
    {
        $bytes = random_bytes($len);
        $s = '';
        for ($i = 0; $i < $len; $i++) {
            $s .= self::CODE_ALPHABET[ord($bytes[$i]) % strlen(self::CODE_ALPHABET)];
        }

        return $s;
    }
}
