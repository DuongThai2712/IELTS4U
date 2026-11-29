import { Injectable } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../infra/prisma.service';
import { RedisService } from '../infra/redis.service';
import { SettingsService } from '../infra/settings.service';

const DAY_MS = 24 * 3600 * 1000;

export interface ActiveSession {
  uid: string;
  role: Role;
  ver: number;
}

/** Bộ đệm phiên trên Redis: thu hồi phiên có hiệu lực ngay (docs/02 mục 1.2). */
@Injectable()
export class SessionCacheService {
  constructor(
    private readonly redis: RedisService,
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
  ) {}

  async get(sid: string): Promise<ActiveSession | null> {
    const raw = await this.redis.get(`sess:${sid}`);
    if (raw === 'revoked') return null;
    if (raw) return JSON.parse(raw) as ActiveSession;
    const s = await this.prisma.session.findUnique({
      where: { id: sid },
      include: { user: { select: { role: true, tokenVersion: true, status: true } } },
    });
    const now = Date.now();
    const IDLE_MS = (await this.settings.security()).session_idle_days * DAY_MS;
    if (!s || s.revokedAt || s.absoluteExpiresAt.getTime() < now || s.lastActiveAt.getTime() + IDLE_MS < now || s.user.status === 'LOCKED') {
      await this.redis.set(`sess:${sid}`, 'revoked', 'EX', 900);
      return null;
    }
    const v: ActiveSession = { uid: s.userId, role: s.user.role, ver: s.user.tokenVersion };
    await this.redis.set(`sess:${sid}`, JSON.stringify(v), 'EX', 900);
    return v;
  }

  async revoked(sids: string[]) {
    if (!sids.length) return;
    const m = this.redis.multi();
    for (const sid of sids) m.set(`sess:${sid}`, 'revoked', 'EX', 900);
    await m.exec();
  }

  /** Sau khi đổi role/khóa tài khoản: xóa bộ đệm của mọi phiên người đó. */
  async invalidateUser(userId: string) {
    const sessions = await this.prisma.session.findMany({ where: { userId, revokedAt: null }, select: { id: true } });
    if (sessions.length) await this.redis.del(...sessions.map((s) => `sess:${s.id}`));
  }

  /** Cập nhật last_active_at tối đa 1 lần/phút. */
  async touch(sid: string, uid: string) {
    const ok = await this.redis.set(`act:${sid}`, '1', 'EX', 60, 'NX');
    if (!ok) return;
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.session.updateMany({ where: { id: sid }, data: { lastActiveAt: now } }),
      this.prisma.user.updateMany({ where: { id: uid }, data: { lastActiveAt: now } }),
    ]);
  }
}
