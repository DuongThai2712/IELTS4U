<?php

namespace App\Services;

use App\Support\Crypto;
use Aws\S3\S3Client;
use RuntimeException;

/** Lưu trữ tệp: driver local (thư mục trên máy) hoặc S3/MinIO. Không có URL công khai vĩnh viễn (docs/02 mục 1.6). */
class StorageService
{
    private ?S3Client $s3 = null;

    private function driver(): string
    {
        return config('ielts.storage_driver');
    }

    private function client(): S3Client
    {
        $c = config('ielts.s3');

        return $this->s3 ??= new S3Client(array_filter([
            'version' => 'latest', 'region' => $c['region'], 'endpoint' => $c['endpoint'], 'use_path_style_endpoint' => true,
            'credentials' => $c['key'] && $c['secret'] ? ['key' => $c['key'], 'secret' => $c['secret']] : null,
        ], fn ($v) => $v !== null));
    }

    /** Đường dẫn tuyệt đối trong thư mục lưu trữ; chặn ../ thoát khỏi thư mục. */
    private function localPath(string $key): string
    {
        if ($key === '' || str_contains($key, '..') || str_starts_with($key, '/') || str_contains($key, "\0") || str_contains($key, '\\')) {
            throw new RuntimeException('Khóa lưu trữ không hợp lệ');
        }

        return rtrim(config('ielts.storage_dir'), '/').'/'.$key;
    }

    public function put(string $key, string $body, string $contentType): void
    {
        if ($this->driver() === 'local') {
            $p = $this->localPath($key);
            if (! is_dir(dirname($p))) {
                mkdir(dirname($p), 0750, true);
            }
            file_put_contents($p, $body);

            return;
        }
        $this->client()->putObject(['Bucket' => config('ielts.s3.bucket'), 'Key' => $key, 'Body' => $body, 'ContentType' => $contentType]);
    }

    public function get(string $key): string
    {
        if ($this->driver() === 'local') {
            $p = $this->localPath($key);
            if (! is_file($p)) {
                throw new RuntimeException('Không có tệp');
            }

            return file_get_contents($p);
        }

        return (string) $this->client()->getObject(['Bucket' => config('ielts.s3.bucket'), 'Key' => $key])['Body'];
    }

    public function remove(string $key): void
    {
        if ($this->driver() === 'local') {
            @unlink($this->localPath($key));

            return;
        }
        $this->client()->deleteObject(['Bucket' => config('ielts.s3.bucket'), 'Key' => $key]);
    }

    private function sign(string $key, int $exp, string $type): string
    {
        return Crypto::b64url(hash_hmac('sha256', "$key\n$exp\n$type", (string) config('ielts.file_url_secret'), true));
    }

    /** URL ký tạm thời (mặc định 5 phút). @return array{url:string,expires_at:string} */
    public function signedUrl(string $key, string $contentType, int $ttl = 300): array
    {
        $exp = time() + $ttl;
        $expiresAt = gmdate('Y-m-d\TH:i:s.000\Z', $exp);
        if ($this->driver() === 'local') {
            $q = http_build_query(['key' => $key, 'exp' => $exp, 'type' => $contentType, 'sig' => $this->sign($key, $exp, $contentType)]);

            return ['url' => "/api/v1/files/raw?$q", 'expires_at' => $expiresAt];
        }
        $cmd = $this->client()->getCommand('GetObject', ['Bucket' => config('ielts.s3.bucket'), 'Key' => $key, 'ResponseContentType' => $contentType]);

        return ['url' => (string) $this->client()->createPresignedRequest($cmd, "+$ttl seconds")->getUri(), 'expires_at' => $expiresAt];
    }

    public function verify(string $key, int $exp, string $type, string $sig): bool
    {
        return $exp > time() && hash_equals($this->sign($key, $exp, $type), $sig);
    }

    /** MIME ảnh theo đuôi khóa (ảnh bìa, ảnh biểu đồ của đề). */
    public static function imageMime(string $key): string
    {
        return str_ends_with($key, '.png') ? 'image/png' : 'image/jpeg';
    }
}
