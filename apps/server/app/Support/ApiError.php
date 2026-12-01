<?php

namespace App\Support;

use RuntimeException;

/** Lỗi nghiệp vụ theo định dạng docs/02 mục 1.4: { error: { code, message, details, request_id } }. */
class ApiError extends RuntimeException
{
    public function __construct(
        public readonly int $status,
        public readonly string $errorCode,
        string $message,
        public readonly ?array $details = null,
        public readonly array $headers = [],
    ) {
        parent::__construct($message);
    }

    public static function validation(array $fields): self
    {
        return new self(400, 'VALIDATION_FAILED', 'Dữ liệu không hợp lệ', ['fields' => $fields]);
    }

    public static function unauthenticated(): self
    {
        return new self(401, 'UNAUTHENTICATED', 'Vui lòng đăng nhập');
    }

    public static function forbidden(): self
    {
        return new self(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này');
    }

    public static function notFound(): self
    {
        return new self(404, 'NOT_FOUND', 'Không tìm thấy');
    }

    public static function rateLimited(int $retryAfter, string $message = 'Bạn đã yêu cầu quá nhiều lần. Vui lòng thử lại sau!'): self
    {
        return new self(429, 'RATE_LIMITED', $message, ['retry_after_seconds' => $retryAfter], ['Retry-After' => (string) $retryAfter]);
    }

    public static function sessionRevoked(): self
    {
        return new self(401, 'SESSION_REVOKED', 'Phiên đăng nhập đã kết thúc');
    }
}
