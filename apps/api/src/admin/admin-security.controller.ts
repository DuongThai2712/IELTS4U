import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import ipaddr from 'ipaddr.js';
import { z } from 'zod';
import { ClientIp, CurrentUser, MinRole } from '../common/auth-context';
import type { AuthUser } from '../common/auth-context';
import { newId } from '../common/crypto';
import { Errors } from '../common/errors';
import { parse } from '../common/zod';
import { IpBlockService } from '../infra/ip-block.service';
import { PrismaService } from '../infra/prisma.service';
import { SecurityEventsService } from '../infra/security-events.service';
import { securitySettingsSchema, SettingsService } from '../infra/settings.service';

@Controller('admin')
@MinRole('ADMIN')
export class AdminSecurityController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly ipBlocks: IpBlockService,
    private readonly events: SecurityEventsService,
  ) {}

  /** Phát hiện nhiều tài khoản tạo từ 1 IP (quyết định #5). */
  @Get('security/ip-signups')
  async ipSignups(@Query() query: unknown) {
    const d = parse(z.object({ window: z.enum(['1h', '24h', '7d']).default('1h'), min_accounts: z.coerce.number().int().min(2).max(1000).default(3) }), query);
    const ms = { '1h': 3600e3, '24h': 86400e3, '7d': 7 * 86400e3 }[d.window];
    const since = new Date(Date.now() - ms);
    const users = await this.prisma.user.findMany({
      where: { createdAt: { gte: since }, signupIp: { not: null } },
      select: { id: true, fullName: true, email: true, signupIp: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
      take: 10_000,
    });
    const byIp = new Map<string, typeof users>();
    for (const u of users) byIp.set(u.signupIp!, [...(byIp.get(u.signupIp!) ?? []), u]);
    const data = [...byIp.entries()]
      .filter(([, list]) => list.length >= d.min_accounts)
      .map(([ip, list]) => ({
        ip,
        account_count: list.length,
        accounts: list.map((u) => ({ id: u.id, full_name: u.fullName, email: u.email, created_at: u.createdAt.toISOString() })),
        first_at: list[list.length - 1].createdAt.toISOString(),
        last_at: list[0].createdAt.toISOString(),
      }))
      .sort((a, b) => b.account_count - a.account_count);
    return { data };
  }

  @Get('security/events')
  async eventsList(@Query() query: unknown) {
    const d = parse(
      z.object({
        type: z.string().max(40).optional(),
        from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        page: z.coerce.number().int().min(1).default(1),
        page_size: z.coerce.number().int().min(1).max(100).default(20),
      }),
      query,
    );
    // Ngày theo giờ VN (UTC+7).
    const where = {
      ...(d.type ? { type: d.type } : {}),
      ...(d.from || d.to
        ? { createdAt: { ...(d.from ? { gte: new Date(`${d.from}T00:00:00+07:00`) } : {}), ...(d.to ? { lt: new Date(new Date(`${d.to}T00:00:00+07:00`).getTime() + 86400e3) } : {}) } }
        : {}),
    };
    const [total, rows] = await Promise.all([
      this.prisma.securityEvent.count({ where }),
      this.prisma.securityEvent.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (d.page - 1) * d.page_size, take: d.page_size }),
    ]);
    return {
      data: rows.map((r) => ({ id: r.id, type: r.type, user_id: r.userId, ip: r.ip, details: r.details, created_at: r.createdAt.toISOString() })),
      meta: { page: d.page, page_size: d.page_size, total, total_pages: Math.ceil(total / d.page_size) },
    };
  }

  @Get('security/ip-blocks')
  async blocks() {
    const rows = await this.prisma.ipBlock.findMany({ orderBy: { createdAt: 'desc' } });
    return { data: rows.map((b) => ({ id: b.id, cidr: b.cidr, reason: b.reason, expires_at: b.expiresAt?.toISOString() ?? null, created_at: b.createdAt.toISOString() })) };
  }

  @Post('security/ip-blocks')
  async block(@Body() body: unknown, @CurrentUser() actor: AuthUser, @ClientIp() ip: string) {
    const d = parse(
      z.object({
        cidr: z.string().refine((v) => {
          try {
            if (v.includes('/')) ipaddr.parseCIDR(v);
            else ipaddr.parse(v);
            return true;
          } catch {
            return false;
          }
        }, 'IP hoặc dải IP không hợp lệ'),
        reason: z.string().trim().min(1).max(500),
        expires_at: z.string().datetime().nullish(),
      }),
      body,
    );
    const row = await this.prisma.ipBlock.create({ data: { id: newId(), cidr: d.cidr, reason: d.reason, expiresAt: d.expires_at ? new Date(d.expires_at) : null, createdBy: actor.id } });
    this.ipBlocks.invalidate();
    await this.events.record('IP_BLOCKED', { ip: d.cidr, details: { by: actor.id, reason: d.reason } });
    await this.events.audit('IP_BLOCKED', { actorId: actor.id, targetType: 'ip_block', targetId: row.id, details: { cidr: d.cidr }, ip });
    return { id: row.id };
  }

  @Delete('security/ip-blocks/:id') @HttpCode(204)
  async unblock(@Param('id') id: string, @CurrentUser() actor: AuthUser, @ClientIp() ip: string) {
    const r = await this.prisma.ipBlock.deleteMany({ where: { id } });
    if (!r.count) throw Errors.notFound();
    this.ipBlocks.invalidate();
    await this.events.audit('IP_UNBLOCKED', { actorId: actor.id, targetType: 'ip_block', targetId: id, ip });
  }

  @Get('settings/security')
  getSettings() {
    return this.settings.security();
  }

  @Put('settings/security')
  async putSettings(@Body() body: unknown, @CurrentUser() actor: AuthUser, @ClientIp() ip: string) {
    const d = parse(securitySettingsSchema, body);
    if (d.signup_per_ip.block_after <= d.signup_per_ip.captcha_after) throw Errors.validation({ 'signup_per_ip.block_after': 'Ngưỡng chặn phải lớn hơn ngưỡng CAPTCHA' });
    await this.settings.setSecurity(d, actor.id);
    await this.events.audit('SETTINGS_CHANGED', { actorId: actor.id, targetType: 'settings', targetId: 'security', details: d, ip });
    return d;
  }
}
