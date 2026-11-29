import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Put, Query } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '../common/auth-context';
import type { AuthUser } from '../common/auth-context';
import { Errors } from '../common/errors';
import { maskIp } from '../common/ip';
import { parse } from '../common/zod';
import { PrismaService } from '../infra/prisma.service';
import { SessionService } from '../auth/session.service';

const BANDS = ['5.0', '5.5', '6.0', '6.5', '7.0', '7.5', '8.0+'] as const;
const LEVELS = ['A2', 'B1', 'B2', 'C1', 'UNKNOWN'] as const;
const SKILLS = ['LISTENING', 'READING', 'WRITING', 'SPEAKING'] as const;

const goalSchema = z.object({
  target_band: z.enum(BANDS),
  exam_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((d) => d >= new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10), 'Ngày thi phải từ hôm nay trở đi')
    .nullish(),
  current_level: z.enum(LEVELS).nullish(),
  priority_skills: z.array(z.enum(SKILLS)).max(4),
  daily_study_minutes: z.union([z.literal(15), z.literal(30), z.literal(60), z.literal(90)]).nullish(),
  reminder: z
    .object({
      enabled: z.boolean(),
      time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullish(),
      timezone: z.literal('Asia/Ho_Chi_Minh').default('Asia/Ho_Chi_Minh'),
    })
    .default({ enabled: false, time: null, timezone: 'Asia/Ho_Chi_Minh' }),
});

const profileSchema = z.object({
  display_name: z.string().trim().min(1, 'Vui lòng nhập tên hiển thị').max(100),
  birth_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullish(),
  bio: z.string().max(160, 'Giới thiệu tối đa 160 ký tự').nullish(),
});

@Controller('me')
export class MeController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionService,
  ) {}

  @Get()
  async me(@CurrentUser() u: AuthUser) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: u.id } });
    return {
      id: user.id,
      user_code: user.userCode,
      email: user.email,
      full_name: user.fullName,
      display_name: user.displayName ?? user.fullName,
      birth_date: user.birthDate?.toISOString().slice(0, 10) ?? null,
      bio: user.bio,
      avatar_url: user.avatarKey,
      role: user.role,
      created_at: user.createdAt.toISOString(),
    };
  }

  @Patch()
  async update(@CurrentUser() u: AuthUser, @Body() body: unknown) {
    const d = parse(profileSchema, body);
    await this.prisma.user.update({
      where: { id: u.id },
      data: { displayName: d.display_name, birthDate: d.birth_date ? new Date(d.birth_date) : null, bio: d.bio ?? null },
    });
    return this.me(u);
  }

  @Get('goals')
  async goals(@CurrentUser() u: AuthUser) {
    const g = await this.prisma.learningGoal.findUnique({ where: { userId: u.id } });
    if (!g) return null;
    return {
      target_band: g.targetBand,
      exam_date: g.examDate?.toISOString().slice(0, 10) ?? null,
      current_level: g.currentLevel,
      priority_skills: g.prioritySkills,
      daily_study_minutes: g.dailyStudyMinutes,
      reminder: { enabled: g.reminderEnabled, time: g.reminderTime, timezone: g.reminderTimezone },
    };
  }

  @Put('goals')
  async putGoals(@CurrentUser() u: AuthUser, @Body() body: unknown) {
    const d = parse(goalSchema, body);
    if (d.reminder.enabled && !d.reminder.time) throw Errors.validation({ 'reminder.time': 'Vui lòng chọn giờ nhắc' });
    const data = {
      targetBand: d.target_band,
      examDate: d.exam_date ? new Date(d.exam_date) : null,
      currentLevel: d.current_level ?? null,
      prioritySkills: d.priority_skills,
      dailyStudyMinutes: d.daily_study_minutes ?? null,
      reminderEnabled: d.reminder.enabled,
      reminderTime: d.reminder.time ?? null,
      reminderTimezone: d.reminder.timezone,
    };
    await this.prisma.learningGoal.upsert({ where: { userId: u.id }, create: { userId: u.id, ...data }, update: data });
    return this.goals(u);
  }

  @Get('sessions')
  async listSessions(@CurrentUser() u: AuthUser) {
    const list = await this.prisma.session.findMany({ where: await this.sessions.activeWhere(u.id), orderBy: { lastActiveAt: 'desc' } });
    return {
      data: list.map((s) => ({
        id: s.id,
        device: s.deviceName,
        location: s.location,
        ip: maskIp(s.ip),
        last_active_at: s.lastActiveAt.toISOString(),
        is_current: s.id === u.sid,
      })),
    };
  }

  @Delete('sessions/:id') @HttpCode(204)
  async revokeOne(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    // Kiểm tra quyền sở hữu ở tầng dữ liệu (chống IDOR).
    const s = await this.prisma.session.findFirst({ where: { id, userId: u.id, revokedAt: null } });
    if (!s) throw Errors.notFound();
    await this.sessions.revoke([s.id], 'USER_REVOKED');
  }

  @Delete('sessions') @HttpCode(200)
  async revokeOthers(@CurrentUser() u: AuthUser, @Query('scope') scope: string) {
    if (scope !== 'others') throw Errors.validation({ scope: 'Chỉ hỗ trợ scope=others' });
    const n = await this.sessions.revokeAllForUser(u.id, 'USER_REVOKED', u.sid);
    return { revoked: n };
  }

  @Get('login-history')
  async history(@CurrentUser() u: AuthUser, @Query('limit') limit?: string) {
    const take = Math.min(Math.max(Number(limit) || 20, 1), 50);
    const rows = await this.prisma.loginHistory.findMany({ where: { userId: u.id }, orderBy: { createdAt: 'desc' }, take });
    return { data: rows.map((r) => ({ device: r.deviceName, ip: maskIp(r.ip), success: r.success, created_at: r.createdAt.toISOString() })) };
  }
}
