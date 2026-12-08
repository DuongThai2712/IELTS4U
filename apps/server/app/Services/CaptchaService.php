<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/** Kiểm tra Cloudflare Turnstile. Lỗi mạng → coi như không đạt (fail closed). */
class CaptchaService
{
    public function verify(?string $token, string $ip): bool
    {
        if (! $token) {
            return false;
        }
        try {
            $r = Http::asForm()->timeout(5)->post('https://challenges.cloudflare.com/turnstile/v0/siteverify', ['secret' => config('ielts.turnstile_secret'), 'response' => $token, 'remoteip' => $ip]);

            return $r->json('success') === true;
        } catch (Throwable $e) {
            Log::warning('Không kiểm tra được CAPTCHA: '.$e->getMessage());

            return false;
        }
    }
}
