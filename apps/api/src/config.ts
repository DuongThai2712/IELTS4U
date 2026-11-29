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
    cached = parsed.data;
  }
  return cached;
}
