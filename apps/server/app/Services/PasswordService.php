<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Băm mật khẩu Argon2id (64 MB, 3 vòng) kèm pepper bí mật phía server (HMAC-SHA256 trước khi băm),
 * nên lộ CSDL mà không lộ pepper thì không dò được mật khẩu.
 */
class PasswordService
{
    /** Quy tắc mật khẩu (docs/02 mục 3.1): ≥ 8 ký tự, có chữ hoa, chữ thường và số. */
    public const RULE = ['required', 'string', 'min:8', 'max:128', 'regex:/[A-Z]/', 'regex:/[a-z]/', 'regex:/[0-9]/'];

    public const MESSAGES = ['min' => 'Mật khẩu phải có ít nhất 8 ký tự', 'max' => 'Mật khẩu tối đa 128 ký tự', 'regex' => 'Mật khẩu phải có chữ hoa, chữ thường và số'];

    private const OPTS = ['memory_cost' => 65536, 'time_cost' => 3, 'threads' => 1];

    private ?string $dummy = null;

    private function peppered(string $password): string
    {
        return base64_encode(hash_hmac('sha256', $password, (string) config('ielts.password_pepper'), true));
    }

    public function hash(string $password): string
    {
        return password_hash($this->peppered($password), PASSWORD_ARGON2ID, self::OPTS);
    }

    public function verify(?string $hash, string $password): bool
    {
        // Không có tài khoản vẫn chạy Argon2 để thời gian phản hồi như nhau (chống dò email).
        if ($hash === null) {
            $this->dummy ??= $this->hash('dummy-password-Aa1');
            password_verify($this->peppered($password), $this->dummy);

            return false;
        }

        return password_verify($this->peppered($password), $hash);
    }

    /** Kiểm tra mật khẩu bị lộ qua HIBP k-anonymity: chỉ gửi 5 ký tự đầu của SHA-1. Lỗi mạng → cho qua. */
    public function isPwned(string $password): bool
    {
        if (! config('ielts.pwned_check')) {
            return false;
        }
        $sha1 = strtoupper(sha1($password));
        try {
            $r = Http::withHeaders(['Add-Padding' => 'true'])->timeout(3)->get('https://api.pwnedpasswords.com/range/'.substr($sha1, 0, 5));
            if (! $r->ok()) {
                return false;
            }
            foreach (explode("\n", $r->body()) as $line) {
                if (str_starts_with($line, substr($sha1, 5)) && ! str_ends_with(trim($line), ':0')) {
                    return true;
                }
            }
        } catch (Throwable $e) {
            Log::warning('Không kiểm tra được mật khẩu lộ: '.$e->getMessage());
        }

        return false;
    }
}
