import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { PrismaService } from './prisma.service';

/** Cấu hình bảo mật chỉnh được ở /admin/settings/security (docs/02 mục 3.7). */
export const securitySettingsSchema = z.object({
  max_sessions_per_user: z.number().int().min(1).max(10),
  /** SCR39 "Hết hạn khi không hoạt động" (ngày). */
  session_idle_days: z.number().int().min(1).max(90).default(30),
  login_max_failures: z.number().int().min(3).max(20),
  login_lock_minutes: z.number().int().min(1).max(1440),
  signup_per_ip: z.object({
    window_minutes: z.number().int().min(5).max(1440),
    captcha_after: z.number().int().min(1).max(100),
    block_after: z.number().int().min(2).max(1000),
  }),
});
export type SecuritySettings = z.infer<typeof securitySettingsSchema>;

export const DEFAULT_SECURITY: SecuritySettings = {
  max_sessions_per_user: 3,
  session_idle_days: 30,
  login_max_failures: 5,
  login_lock_minutes: 15,
  signup_per_ip: { window_minutes: 60, captcha_after: 3, block_after: 10 },
};

@Injectable()
export class SettingsService {
  private cache?: { at: number; value: SecuritySettings };
  constructor(private readonly prisma: PrismaService) {}

  async security(): Promise<SecuritySettings> {
    if (this.cache && Date.now() - this.cache.at < 30_000) return this.cache.value;
    const row = await this.prisma.systemSetting.findUnique({ where: { key: 'security' } });
    const parsed = row ? securitySettingsSchema.safeParse(row.value) : null;
    const value = parsed?.success ? parsed.data : DEFAULT_SECURITY;
    this.cache = { at: Date.now(), value };
    return value;
  }

  async setSecurity(value: SecuritySettings, actorId: string) {
    await this.prisma.systemSetting.upsert({
      where: { key: 'security' },
      create: { key: 'security', value, updatedBy: actorId },
      update: { value, updatedBy: actorId },
    });
    this.cache = undefined;
  }
}
