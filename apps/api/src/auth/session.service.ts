import { Injectable } from '@nestjs/common';
import { Session } from '@prisma/client';
import { newId, randomToken, sha256 } from '../common/crypto';
import { PrismaService } from '../infra/prisma.service';
import { RedisService } from '../infra/redis.service';
import { SecurityEventsService } from '../infra/security-events.service';
import { SettingsService } from '../infra/settings.service';
import { SessionCacheService } from './session-cache.service';

export const REFRESH_TTL_MS = 30 * 24 * 3600 * 1000; // trượt 30 ngày
export const ABSOLUTE_TTL_MS = 90 * 24 * 3600 * 1000; // tuyệt đối 90 ngày

export interface DeviceInfo {
  fingerprint: string;
  name: string;
}

@Injectable()
export class SessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: SessionCacheService,
    private readonly settings: SettingsService,
    private readonly events: SecurityEventsService,
    private readonly redis: RedisService,
  ) {}

  activeWhere(userId: string) {
    const now = new Date();
    return {
      userId,
      revokedAt: null,
      absoluteExpiresAt: { gt: now },
      lastActiveAt: { gt: new Date(now.getTime() - REFRESH_TTL_MS) },
    };
  }

  /**
   * Tạo phiên mới theo quy tắc tối đa N thiết bị (docs/02 mục 3.2):
   * cùng fingerprint → thay phiên của thiết bị đó; đủ N phiên → đá phiên last_active_at cũ nhất.
   */
  async create(userId: string, device: DeviceInfo, ip: string): Promise<{ session: Session; refreshToken: string; replaced: Session | null }> {
    const { max_sessions_per_user: max } = await this.settings.security();
    const active = await this.prisma.session.findMany({ where: this.activeWhere(userId), orderBy: { lastActiveAt: 'asc' } });

    const sameDevice = active.filter((s) => s.deviceFingerprint === device.fingerprint);
    if (sameDevice.length) await this.revoke(sameDevice.map((s) => s.id), 'NEW_LOGIN_SAME_DEVICE');

    const others = active.filter((s) => s.deviceFingerprint !== device.fingerprint);
    let replaced: Session | null = null;
    if (others.length >= max) {
      const toKick = others.slice(0, others.length - max + 1);
      await this.revoke(toKick.map((s) => s.id), 'NEW_LOGIN');
      replaced = toKick[toKick.length - 1];
      for (const s of toKick) {
        await this.events.record('SESSION_REPLACED', { userId, ip, details: { kicked_session: s.id, device: s.deviceName } });
      }
    }

    const now = Date.now();
    const session = await this.prisma.session.create({
      data: {
        id: newId(),
        userId,
        deviceFingerprint: device.fingerprint,
        deviceName: device.name,
        ip,
        absoluteExpiresAt: new Date(now + ABSOLUTE_TTL_MS),
      },
    });
    const refreshToken = await this.issueRefresh(session.id);
    return { session, refreshToken, replaced };
  }

  async issueRefresh(sessionId: string): Promise<string> {
    const token = randomToken();
    await this.prisma.refreshToken.create({
      data: { id: newId(), sessionId, tokenHash: sha256(token), expiresAt: new Date(Date.now() + REFRESH_TTL_MS) },
    });
    return token;
  }

  async revoke(sessionIds: string[], reason: string) {
    if (!sessionIds.length) return;
    await this.prisma.session.updateMany({ where: { id: { in: sessionIds }, revokedAt: null }, data: { revokedAt: new Date(), revokeReason: reason } });
    await this.cache.revoked(sessionIds);
    // Thông báo realtime cho thiết bị bị thu hồi (WebSocket gateway nghe kênh này).
    for (const sid of sessionIds) await this.redis.publish('session.revoked', JSON.stringify({ sid, reason }));
  }

  async revokeAllForUser(userId: string, reason: string, exceptSid?: string) {
    const list = await this.prisma.session.findMany({ where: { userId, revokedAt: null, ...(exceptSid ? { id: { not: exceptSid } } : {}) }, select: { id: true } });
    await this.revoke(list.map((s) => s.id), reason);
    return list.length;
  }
}
