import { z } from 'zod';

/** Kiểm tra biến môi trường khi khởi động. Thiếu hoặc sai → dừng ngay, không chạy với cấu hình hỏng. */
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(4000),
  WEB_ORIGIN: z.string().url(),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  JWT_PRIVATE_KEY_B64: z.string().min(1),
  JWT_PUBLIC_KEY_B64: z.string().min(1),
  PASSWORD_PEPPER: z.string().min(32),
  SMTP_URL: z.string().min(1),
  MAIL_FROM: z.string().min(1),
  TURNSTILE_SECRET: z.string().min(1),
  PWNED_CHECK: z.enum(['true', 'false']).default('true').transform((v) => v === 'true'),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),
  // Tuỳ chọn: tệp .mmdb định dạng City (DB-IP Lite hoặc MaxMind GeoLite2). Bỏ trống = không hiển thị vị trí.
  GEOIP_DB_PATH: z.string().optional(),
  // Lưu trữ tệp: local (thư mục trên máy, dùng khi dev) hoặc s3 (MinIO / S3).
  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  STORAGE_DIR: z.string().default('./storage'),
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().default('us-east-1'),
  S3_BUCKET: z.string().default('ielts4u'),
  S3_ACCESS_KEY: z.string().optional(),
  S3_SECRET_KEY: z.string().optional(),
  // Khóa HMAC ký URL tải tệp tạm thời (driver local), ≥ 32 ký tự.
  FILE_URL_SECRET: z.string().min(32),
  // A-IELTS. Thiếu khóa thì job AI báo lỗi cấu hình (không chặn khởi động).
  ANTHROPIC_API_KEY: z.string().optional(),
  AI_MODEL: z.string().default('claude-haiku-5-5'),
  STT_PROVIDER: z.enum(['assemblyai', 'deepgram']).default('assemblyai'),
  ASSEMBLYAI_API_KEY: z.string().optional(),
  DEEPGRAM_API_KEY: z.string().optional(),
  // Chạy worker job AI trong cùng tiến trình API (dev). Production nên chạy worker riêng (dist/worker.js).
  // CHỈ dùng khi kiểm thử: AI trả kết quả giả lập, không gọi dịch vụ ngoài. Bị từ chối khi NODE_ENV=production.
  AI_FAKE: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
  SWEEP_INTERVAL_MS: z.coerce.number().int().min(500).default(30_000),
  RUN_WORKER: z.enum(['true', 'false']).default('true').transform((v) => v === 'true'),
});

export type AppConfig = z.infer<typeof schema>;

let cached: AppConfig | undefined;
export function config(): AppConfig {
  if (!cached) {
    const parsed = schema.safeParse(process.env);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
      throw new Error(`Cấu hình môi trường không hợp lệ: ${issues}`);
    }
    if (parsed.data.AI_FAKE && process.env.NODE_ENV === 'production') throw new Error('AI_FAKE không được bật ở production');
    cached = parsed.data;
  }
  return cached;
}
