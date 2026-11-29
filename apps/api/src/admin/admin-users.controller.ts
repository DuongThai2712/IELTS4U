import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, Res } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import ExcelJS from 'exceljs';
import type { Response } from 'express';
import { z } from 'zod';
import { ClientIp, CurrentUser, MinRole } from '../common/auth-context';
import type { AuthUser } from '../common/auth-context';
import { AppError, Errors } from '../common/errors';
import { parse } from '../common/zod';
import { PrismaService } from '../infra/prisma.service';
import { SecurityEventsService } from '../infra/security-events.service';
import { SessionCacheService } from '../auth/session-cache.service';
import { SessionService } from '../auth/session.service';

const listSchema = z.object({
  q: z.string().trim().max(100).optional(),
  role: z.enum(['USER', 'CONTRIBUTOR', 'MODERATOR', 'ADMIN']).optional(),
  sort: z.enum(['created_at:desc', 'created_at:asc', 'full_name:asc', 'full_name:desc']).default('created_at:desc'),
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(10),
});

@Controller('admin/users')
@MinRole('MODERATOR')
export class AdminUsersController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionService,
    private readonly cache: SessionCacheService,
    private readonly events: SecurityEventsService,
  ) {}

  /** byIp: Admin tìm được theo IP lúc đăng ký (SCR39 "Xem tài khoản" điền IP vào ô tìm). */
  private where(q?: string, role?: Role, byIp = false): Prisma.UserWhereInput {
    return {
      ...(role ? { role } : {}),
      ...(q ? { OR: [{ fullName: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }, { userCode: { equals: q.toUpperCase() } }, ...(byIp ? [{ signupIp: q }] : [])] } : {}),
    };
  }

  private row(u: { id: string; userCode: string; fullName: string; email: string; role: Role; status: string; createdAt: Date; lastActiveAt: Date | null; flaggedSignupIp: boolean }) {
    return {
      id: u.id,
      user_code: u.userCode,
      full_name: u.fullName,
      email: u.email,
      role: u.role,
      status: u.status,
      created_at: u.createdAt.toISOString(),
      last_active_at: u.lastActiveAt?.toISOString() ?? null,
      flagged_signup_ip: u.flaggedSignupIp,
    };
  }

  @Get()
  async list(@Query() query: unknown, @CurrentUser() actor: AuthUser) {
    const d = parse(listSchema, query);
    const [field, dir] = d.sort.split(':') as ['created_at' | 'full_name', 'asc' | 'desc'];
    const where = this.where(d.q, d.role, actor.role === 'ADMIN');
    const [total, rows, groups] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({ where, orderBy: { [field === 'created_at' ? 'createdAt' : 'fullName']: dir }, skip: (d.page - 1) * d.page_size, take: d.page_size }),
      this.prisma.user.groupBy({ by: ['role'], _count: { _all: true } }),
    ]);
    const counts: Record<string, number> = { USER: 0, CONTRIBUTOR: 0, MODERATOR: 0, ADMIN: 0, total: 0 };
    for (const g of groups) {
      counts[g.role] = g._count._all;
      counts.total += g._count._all;
    }
    return {
      data: rows.map((u) => this.row(u)),
      meta: { page: d.page, page_size: d.page_size, total, total_pages: Math.ceil(total / d.page_size), counts_by_role: counts },
    };
  }

  @Get('export')
  @MinRole('ADMIN')
  async export(@Query() query: unknown, @CurrentUser() actor: AuthUser, @ClientIp() ip: string, @Res() res: Response) {
    const d = parse(listSchema.extend({ format: z.literal('xlsx') }), query);
    const rows = await this.prisma.user.findMany({ where: this.where(d.q, d.role, true), orderBy: { createdAt: 'desc' }, take: 50_000 });
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Người dùng');
    ws.columns = [
      { header: 'Mã', key: 'user_code', width: 10 },
      { header: 'Họ tên', key: 'full_name', width: 30 },
      { header: 'Email', key: 'email', width: 32 },
      { header: 'Vai trò', key: 'role', width: 14 },
      { header: 'Trạng thái', key: 'status', width: 22 },
      { header: 'Ngày tạo', key: 'created_at', width: 22 },
    ];
    // Chặn chèn công thức Excel (CSV/formula injection).
    const safe = (v: string) => (/^[=+\-@\t\r]/.test(v) ? `'${v}` : v);
    for (const u of rows) ws.addRow({ user_code: u.userCode, full_name: safe(u.fullName), email: safe(u.email), role: u.role, status: u.status, created_at: u.createdAt.toISOString() });
    await this.events.audit('EXPORT', { actorId: actor.id, targetType: 'users', details: { count: rows.length, q: d.q ?? null, role: d.role ?? null }, ip });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="nguoi-dung.xlsx"');
    await wb.xlsx.write(res);
    res.end();
  }

  @Get(':id')
  async detail(@Param('id') id: string) {
    const u = await this.prisma.user.findUnique({ where: { id } });
    if (!u) throw Errors.notFound();
    // Số nội dung đã đóng góp: Module 2 chưa xây, tạm trả 0.
    return { ...this.row(u), contributions_count: 0 };
  }

  /** Moderator chỉ đổi USER ↔ CONTRIBUTOR. Admin đổi mọi role. Không tự đổi role mình, không hạ Admin cuối cùng. */
  @Patch(':id/role')
  async role(@Param('id') id: string, @Body() body: unknown, @CurrentUser() actor: AuthUser, @ClientIp() ip: string) {
    const d = parse(z.object({ role: z.enum(['USER', 'CONTRIBUTOR', 'MODERATOR', 'ADMIN']), reason: z.string().trim().max(500).optional() }), body);
    if (id === actor.id) throw new AppError(403, 'CANNOT_CHANGE_OWN_ROLE', 'Bạn không thể tự đổi vai trò của mình');
    const target = await this.prisma.user.findUnique({ where: { id } });
    if (!target) throw Errors.notFound();
    const basic: Role[] = ['USER', 'CONTRIBUTOR'];
    if (actor.role === 'MODERATOR' && !(basic.includes(target.role) && basic.includes(d.role))) throw Errors.forbidden();
    if (target.role === d.role) return this.row(target);

    const updated = await this.prisma.$transaction(
      async (tx) => {
        if (target.role === 'ADMIN') {
          const admins = await tx.user.count({ where: { role: 'ADMIN' } });
          if (admins <= 1) throw new AppError(409, 'LAST_ADMIN', 'Không thể hạ cấp Admin cuối cùng');
        }
        return tx.user.update({ where: { id }, data: { role: d.role, tokenVersion: { increment: 1 } } });
      },
      { isolationLevel: 'Serializable' },
    );
    await this.cache.invalidateUser(id);
    await this.events.audit('ROLE_CHANGED', { actorId: actor.id, targetType: 'user', targetId: id, details: { from: target.role, to: d.role, reason: d.reason ?? null }, ip });
    await this.events.record('ROLE_CHANGED', { userId: id, ip, details: { from: target.role, to: d.role, by: actor.id } });
    // TODO(M6): sinh thông báo NT-06 khi module thông báo được xây dựng.
    return this.row(updated);
  }

  @Post(':id/lock') @HttpCode(200)
  @MinRole('ADMIN')
  async lock(@Param('id') id: string, @Body() body: unknown, @CurrentUser() actor: AuthUser, @ClientIp() ip: string) {
    const d = parse(z.object({ reason: z.string().trim().min(1).max(500), until: z.string().datetime().nullish() }), body);
    if (id === actor.id) throw Errors.forbidden();
    const u = await this.prisma.user.update({ where: { id }, data: { status: 'LOCKED', lockReason: d.reason, lockedUntil: d.until ? new Date(d.until) : null } }).catch(() => null);
    if (!u) throw Errors.notFound();
    await this.sessions.revokeAllForUser(id, 'LOCKED');
    await this.cache.invalidateUser(id);
    await this.events.audit('USER_LOCKED', { actorId: actor.id, targetType: 'user', targetId: id, details: { reason: d.reason, until: d.until ?? null }, ip });
    return this.row(u);
  }

  @Post(':id/unlock') @HttpCode(200)
  @MinRole('ADMIN')
  async unlock(@Param('id') id: string, @CurrentUser() actor: AuthUser, @ClientIp() ip: string) {
    const u = await this.prisma.user.findUnique({ where: { id } });
    if (!u) throw Errors.notFound();
    const updated = await this.prisma.user.update({ where: { id }, data: { status: u.emailVerifiedAt ? 'ACTIVE' : 'PENDING_VERIFICATION', lockReason: null, lockedUntil: null } });
    await this.events.audit('USER_UNLOCKED', { actorId: actor.id, targetType: 'user', targetId: id, ip });
    return this.row(updated);
  }

  @Delete(':id/sessions') @HttpCode(200)
  @MinRole('ADMIN')
  async revokeAll(@Param('id') id: string, @CurrentUser() actor: AuthUser, @ClientIp() ip: string) {
    const n = await this.sessions.revokeAllForUser(id, 'ADMIN');
    await this.events.audit('SESSIONS_REVOKED', { actorId: actor.id, targetType: 'user', targetId: id, details: { count: n }, ip });
    return { revoked: n };
  }
}
