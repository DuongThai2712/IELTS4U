<?php

namespace Tests;

use App\Services\MailService;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Testing\TestResponse;

/**
 * Kiểm thử đầu-cuối qua HTTP (docs/02). CSDL kiểm thử được tạo lại một lần mỗi lượt chạy;
 * mỗi bài dùng email/IP riêng nên không phụ thuộc thứ tự.
 */
abstract class TestCase extends BaseTestCase
{
    protected const PASS = 'GoodPass123';

    private static bool $migrated = false;

    private static int $ipSeq = 1;

    protected function setUp(): void
    {
        parent::setUp();
        if (! self::$migrated) {
            Artisan::call('migrate:fresh', ['--force' => true]);
            self::$migrated = true;
        }
    }

    protected static function newIp(string $prefix = '10.0'): string
    {
        $n = self::$ipSeq++;

        return "$prefix.".intdiv($n, 250).'.'.($n % 250 + 1);
    }

    /** Gọi API: $opts = [body, token, ip, cookies, csrf, headers]. */
    protected function api(string $method, string $path, array $opts = []): TestResponse
    {
        $server = ['REMOTE_ADDR' => $opts['ip'] ?? '10.9.9.9', 'CONTENT_TYPE' => 'application/json', 'HTTP_ACCEPT' => 'application/json'];
        if (isset($opts['token'])) {
            $server['HTTP_AUTHORIZATION'] = 'Bearer '.$opts['token'];
        }
        if (isset($opts['csrf'])) {
            $server['HTTP_X_CSRF_TOKEN'] = $opts['csrf'];
        }
        foreach ($opts['headers'] ?? [] as $k => $v) {
            $server['HTTP_'.strtoupper(str_replace('-', '_', $k))] = $v;
        }
        $this->flushHeaders();

        return $this->call($method, '/api/v1'.$path, [], $opts['cookies'] ?? [], $opts['files'] ?? [], $server, isset($opts['body']) ? json_encode($opts['body']) : null);
    }

    /** Cookie đặt bởi phản hồi: [tên => giá trị]. */
    protected static function jar(TestResponse $r): array
    {
        $out = [];
        foreach ($r->headers->getCookies() as $c) {
            $out[$c->getName()] = $c->getValue();
        }

        return $out;
    }

    protected static function lastTokenFor(string $email, string $path): ?string
    {
        foreach (array_reverse(MailService::$outbox) as $m) {
            if ($m['to'] === $email && str_contains($m['text'], $path) && preg_match('/token=([A-Za-z0-9_-]+)/', $m['text'], $mm)) {
                return $mm[1];
            }
        }

        return null;
    }

    protected static function dev(string|int $n): array
    {
        return ['fingerprint' => "fp-device-$n", 'name' => "Device $n"];
    }

    protected function registerVerified(string $email, string $name = 'Test User'): void
    {
        $r = $this->api('POST', '/auth/register', ['ip' => self::newIp(), 'body' => ['full_name' => $name, 'email' => $email, 'password' => self::PASS, 'confirm_password' => self::PASS, 'accept_terms' => true]]);
        $this->assertSame(202, $r->status(), $r->getContent());
        $token = self::lastTokenFor($email, 'xac-thuc-email');
        $this->assertNotNull($token, 'có email xác thực');
        $this->assertSame(200, $this->api('POST', '/auth/verify-email', ['body' => ['token' => $token]])->status());
    }

    protected function login(string $email, ?array $device = null, ?string $ip = null, string $password = self::PASS): TestResponse
    {
        return $this->api('POST', '/auth/login', ['ip' => $ip ?? self::newIp(), 'body' => ['email' => $email, 'password' => $password, 'device' => $device ?? self::dev(1)]]);
    }

    protected function token(string $email, ?array $device = null): string
    {
        $r = $this->login($email, $device);
        $this->assertSame(200, $r->status(), $r->getContent());

        return $r->json('access_token');
    }
}
