import { Body, Controller, Get, Param, Put, Query } from '@nestjs/common';
import type { Prisma, Skill } from '@prisma/client';
import { z } from 'zod';
import { CurrentUser } from '../common/auth-context';
import type { AuthUser } from '../common/auth-context';
import { AppError, Errors } from '../common/errors';
import { parse } from '../common/zod';
import { PrismaService } from '../infra/prisma.service';
import { StorageService } from '../infra/storage.service';

const SKILLS: Skill[] = ['LISTENING', 'READING', 'WRITING', 'SPEAKING'];
const listSchema = z.object({
  q: z.string().trim().max(100).optional(),
  source: z.enum(['CAMBRIDGE_IELTS', 'CAMBRIDGE_PRACTICE_PLUS', 'IELTS_TRAINER', 'ACTUAL_TEST']).optional(),
  status: z.enum(['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED']).optional(),
  sort: z.enum(['newest', 'oldest', 'title_asc', 'title_desc']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(50).default(12),
});

const sectionsInclude = { sections: { include: { parts: { orderBy: { order: 'asc' as const }, include: { groups: { include: { _count: { select: { questions: true } } } } } } } } };

@Controller('exams')
export class ExamsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  private async cover(key: string | null) {
    return key ? (await this.storage.signedUrl(key, key.endsWith('.png') ? 'image/png' : 'image/jpeg', 3600)).url : null;
  }

  private skills(exam: Prisma.ExamGetPayload<{ include: typeof sectionsInclude }>) {
    return SKILLS.filter((s) => exam.sections.some((x) => x.skill === s)).map((skill) => {
      const sec = exam.sections.find((x) => x.skill === skill)!;
      return {
        skill,
        duration_minutes: sec.durationMinutes,
        parts: sec.parts.map((p) => ({ id: p.id, order: p.order, title: p.title, questions: p.groups.reduce((n, g) => n + g._count.questions, 0) })),
        questions: sec.parts.reduce((n, p) => n + p.groups.reduce((m, g) => m + g._count.questions, 0), 0),
      };
    });
  }

  /** Trạng thái riêng của người đang xem: NOT_STARTED | IN_PROGRESS | COMPLETED (DD02). */
  private async statuses(userId: string, examIds: string[]) {
    const rows = await this.prisma.attempt.groupBy({ by: ['examId', 'status'], where: { userId, examId: { in: examIds }, status: { not: 'CANCELLED' } }, _count: { _all: true } });
    const m = new Map<string, 'IN_PROGRESS' | 'COMPLETED'>();
    for (const r of rows) {
      if (r.status === 'IN_PROGRESS') m.set(r.examId, 'IN_PROGRESS');
      else if (!m.has(r.examId)) m.set(r.examId, 'COMPLETED');
    }
    return m;
  }

  /** Thanh tiến độ thẻ đề (SCR21): số kỹ năng đã nộp ít nhất 1 lần / số kỹ năng của đề. */
  private async progress(userId: string, examIds: string[]) {
    const rows = await this.prisma.attempt.findMany({ where: { userId, examId: { in: examIds }, submittedAt: { not: null } }, select: { examId: true, skill: true, finishedSkills: true, mode: true } });
    const m = new Map<string, Set<Skill>>();
    for (const r of rows) {
      const set = m.get(r.examId) ?? new Set<Skill>();
      if (r.mode === 'FULL_TEST') r.finishedSkills.forEach((x) => set.add(x));
      else if (r.skill) set.add(r.skill);
      m.set(r.examId, set);
    }
    return m;
  }

  /** SCR21 + DD01–DD03. */
  @Get()
  async list(@Query() query: unknown, @CurrentUser() u: AuthUser) {
    const d = parse(listSchema, query);
    let where: Prisma.ExamWhereInput = { status: 'PUBLISHED', ...(d.source ? { source: d.source } : {}), ...(d.q ? { title: { contains: d.q, mode: 'insensitive' } } : {}) };
    if (d.status) {
      const mine = await this.prisma.attempt.findMany({ where: { userId: u.id, status: { not: 'CANCELLED' } }, select: { examId: true, status: true } });
      const inProg = new Set(mine.filter((a) => a.status === 'IN_PROGRESS').map((a) => a.examId));
      const done = new Set(mine.filter((a) => a.status !== 'IN_PROGRESS').map((a) => a.examId));
      const ids = d.status === 'IN_PROGRESS' ? [...inProg] : d.status === 'COMPLETED' ? [...done].filter((x) => !inProg.has(x)) : null;
      where = ids ? { AND: [where, { id: { in: ids } }] } : { AND: [where, { id: { notIn: [...inProg, ...done] } }] };
    }
    const orderBy: Prisma.ExamOrderByWithRelationInput = d.sort === 'newest' ? { publishedAt: 'desc' } : d.sort === 'oldest' ? { publishedAt: 'asc' } : { title: d.sort === 'title_asc' ? 'asc' : 'desc' };
    const [total, rows] = await Promise.all([
      this.prisma.exam.count({ where }),
      this.prisma.exam.findMany({ where, orderBy, skip: (d.page - 1) * d.page_size, take: d.page_size, include: sectionsInclude }),
    ]);
    const st = await this.statuses(u.id, rows.map((r) => r.id));
    const prog = await this.progress(u.id, rows.map((r) => r.id));
    return {
      data: await Promise.all(rows.map(async (e) => ({ ...(await this.summary(e)), status: st.get(e.id) ?? 'NOT_STARTED', my_progress_percent: Math.round(((prog.get(e.id)?.size ?? 0) / Math.max(1, e.sections.length)) * 100) }))),
      meta: { page: d.page, page_size: d.page_size, total, total_pages: Math.ceil(total / d.page_size) },
    };
  }

  private async summary(e: Prisma.ExamGetPayload<{ include: typeof sectionsInclude }>) {
    return {
      id: e.id,
      title: e.title,
      source: e.source,
      cover_url: await this.cover(e.coverKey),
      rating_avg: e.ratingCount ? Math.round((e.ratingSum / e.ratingCount) * 10) / 10 : null,
      rating_count: e.ratingCount,
      attempt_count: e.attemptCount,
      published_at: e.publishedAt?.toISOString() ?? null,
      skills: this.skills(e),
    };
  }

  /** SCR22 tổng quan. my_progress_percent = số kỹ năng đã xong của lượt Full Test đang làm / 4. */
  @Get(':id')
  async detail(@Param('id') id: string, @CurrentUser() u: AuthUser) {
    const e = await this.prisma.exam.findFirst({ where: { id, status: 'PUBLISHED' }, include: sectionsInclude });
    if (!e) throw Errors.notFound();
    const full = await this.prisma.attempt.findFirst({ where: { userId: u.id, examId: id, mode: 'FULL_TEST', status: 'IN_PROGRESS' }, select: { id: true, finishedSkills: true } });
    const inProgress = await this.prisma.attempt.findMany({ where: { userId: u.id, examId: id, status: 'IN_PROGRESS' }, select: { id: true, mode: true, skill: true } });
    // Biểu tượng dưới "Làm bài" (SCR22): mở kết quả lượt đã nộp gần nhất của từng kỹ năng.
    const done = await this.prisma.attempt.findMany({ where: { userId: u.id, examId: id, submittedAt: { not: null } }, orderBy: { submittedAt: 'desc' }, select: { id: true, skill: true, mode: true } });
    const last: Partial<Record<Skill, string>> = {};
    for (const a of done) for (const s of a.mode === 'FULL_TEST' ? SKILLS : [a.skill!]) last[s] ??= a.id;
    return {
      ...(await this.summary(e)),
      my_progress_percent: full ? Math.round((full.finishedSkills.length / 4) * 100) : 0,
      last_attempt_by_skill: last,
      in_progress: inProgress.map((a) => ({ attempt_id: a.id, mode: a.mode, skill: a.skill })),
    };
  }

  /** SCR37b: chỉ người đã nộp ít nhất 1 bài của đề mới đánh giá được; mỗi người 1 đánh giá, sửa được. */
  @Put(':id/reviews/me')
  async review(@Param('id') id: string, @Body() body: unknown, @CurrentUser() u: AuthUser) {
    const d = parse(z.object({ stars: z.number().int().min(1).max(5), comment: z.string().trim().max(1000).optional() }), body);
    const done = await this.prisma.attempt.count({ where: { userId: u.id, examId: id, submittedAt: { not: null } } });
    if (!done) throw new AppError(403, 'REVIEW_NOT_ALLOWED', 'Bạn cần nộp ít nhất 1 bài của đề này trước khi đánh giá');
    await this.prisma.$transaction(async (tx) => {
      const old = await tx.examReview.findUnique({ where: { examId_userId: { examId: id, userId: u.id } } });
      await tx.examReview.upsert({ where: { examId_userId: { examId: id, userId: u.id } }, create: { examId: id, userId: u.id, stars: d.stars, comment: d.comment }, update: { stars: d.stars, comment: d.comment } });
      await tx.exam.update({ where: { id }, data: old ? { ratingSum: { increment: d.stars - old.stars } } : { ratingSum: { increment: d.stars }, ratingCount: { increment: 1 } } });
    });
    return { stars: d.stars, comment: d.comment ?? null };
  }

  @Get(':id/reviews')
  async reviews(@Param('id') id: string, @Query() query: unknown) {
    const d = parse(z.object({ page: z.coerce.number().int().min(1).default(1) }), query);
    const rows = await this.prisma.examReview.findMany({ where: { examId: id }, orderBy: { updatedAt: 'desc' }, skip: (d.page - 1) * 20, take: 20, include: { user: { select: { fullName: true, displayName: true } } } });
    return { data: rows.map((r) => ({ stars: r.stars, comment: r.comment, author: r.user.displayName ?? r.user.fullName, updated_at: r.updatedAt.toISOString() })) };
  }
}
