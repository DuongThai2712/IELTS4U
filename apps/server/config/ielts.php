<?php

/*
 * Cấu hình riêng của IELTS4U (docs/02). Đọc từ biến môi trường; thiếu khóa bắt buộc thì
 * App\Support\ConfigCheck dừng ứng dụng ngay khi khởi động.
 */
return [
    'web_origin' => env('WEB_ORIGIN', 'http://localhost:8000'),
    // Địa chỉ hỗ trợ ở chân email EM01/EM02.
    'support_email' => env('SUPPORT_EMAIL', 'support@ielts4u.vn'),
    'jwt_private_key_b64' => env('JWT_PRIVATE_KEY_B64'), // Ed25519 (sodium), 64 byte secret key
    'jwt_public_key_b64' => env('JWT_PUBLIC_KEY_B64'),
    'password_pepper' => env('PASSWORD_PEPPER'),
    'turnstile_secret' => env('TURNSTILE_SECRET', ''),
    'pwned_check' => filter_var(env('PWNED_CHECK', true), FILTER_VALIDATE_BOOL),
    'trust_proxy_hops' => (int) env('TRUST_PROXY_HOPS', 0),
    // Tuỳ chọn: tệp .mmdb City (DB-IP Lite). Bỏ trống = không hiển thị vị trí.
    'geoip_db_path' => env('GEOIP_DB_PATH'),

    // Lưu trữ tệp: local (thư mục trên máy) hoặc s3 (MinIO / S3).
    'storage_driver' => env('STORAGE_DRIVER', 'local'),
    'storage_dir' => env('STORAGE_DIR', storage_path('app/files')),
    's3' => [
        'endpoint' => env('S3_ENDPOINT'),
        'region' => env('S3_REGION', 'us-east-1'),
        'bucket' => env('S3_BUCKET', 'ielts4u'),
        'key' => env('S3_ACCESS_KEY'),
        'secret' => env('S3_SECRET_KEY'),
    ],
    // Khóa HMAC ký URL tải tệp tạm thời (driver local), ≥ 32 ký tự.
    'file_url_secret' => env('FILE_URL_SECRET'),

    // A-IELTS. Thiếu khóa thì job AI báo lỗi cấu hình (không chặn khởi động).
    'anthropic_api_key' => env('ANTHROPIC_API_KEY'),
    'ai_model' => env('AI_MODEL', 'claude-haiku-5-5'),
    'stt_provider' => env('STT_PROVIDER', 'assemblyai'), // assemblyai | deepgram
    'assemblyai_api_key' => env('ASSEMBLYAI_API_KEY'),
    'deepgram_api_key' => env('DEEPGRAM_API_KEY'),
    // CHỈ dùng khi kiểm thử: AI trả kết quả giả lập, không gọi dịch vụ ngoài. Bị từ chối khi APP_ENV=production.
    'ai_fake' => filter_var(env('AI_FAKE', false), FILTER_VALIDATE_BOOL),
];
