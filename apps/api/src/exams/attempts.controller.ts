import { Body, Controller, Delete, Get, Headers, HttpCode, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '../common/auth-context';
import type { AuthUser } from '../common/auth-context';
import { AppError, Errors } from '../common/errors';
import { newId } from '../common/crypto';
import { parse } from '../common/zod';
import { PrismaService } from '../infra/prisma.service';
import { QueueService } from '../infra/queue.service';
import { RateLimitService } from '../infra/rate-limit.service';
import { UploadsService } from '../uploads/uploads.service';
import { AttemptsService } from './attempts.service';
import { ResultsService } from './results.service';

const SKILL = z.enum(['LISTENING', 'READING', 'WRITING', 'SPEAKING']);
const ID = z.string().min(1).max(40);

@Controller('attempts')
export class AttemptsController {
  constructor(
    private readonly attempts: AttemptsService,
    private readonly results: ResultsService,
    private readonly prisma: PrismaService,
    private readonly uploads: UploadsService,
    private readonly queue: QueueService,
    private readonly rl: RateLimitService,
  ) {}

  @Post()
  async start(@Body() body: unknown, @CurrentUser() u: AuthUser) {
    const d = parse(
      z.object({
        exam_id: ID,
        mode: z.enum(['PRACTICE', 'SIMULATION', 'FULL_TEST']),
        skill: SKILL.optional(),
        part_ids: z.array(ID).max(10).optional(),
        // DD04/DD05/DD06: các mốc thời gian; null = "No limit"
        time_limit_minutes: z.number().int().min(1).max(180).nullable().optional(),
      }),
      body,
    );
    await this.rl.consume(`attempt:start:${u.id}`, 60, 3600);
    return this.attempts.start(u.id, d);
  }

  /** Lượt đã nộp gần đây của tôi (khối "Lịch sử bài thi" ở SCR34; SCR33 đầy đủ làm ở Module 5). */
  @Get()
  async mine(@Query() q: unknown, @CurrentUser() u: AuthUser) {
    const d = parse(z.object({ limit: z.coerce.number().int().min(1).max(20).default(5) }), q);
    const rows = await this.prisma.attempt.findMany({ where: { userId: u.id, submittedAt: { not: null } }, orderBy: { submittedAt: 'desc' }, take: d.limit, include: { exam: { select: { title: true } } } });
    return { data: rows.map((a) => ({ attempt_id: a.id, exam_title: a.exam.title, mode: a.mode, skill: a.skill, status: a.status, submitted_at: a.submittedAt!.toISOString(), band_overall: a.bandOverall === null ? null : Number(a.bandOverall) })) };
  }

  @Get(':id')
  async get(@Param('id') id: string, @CurrentUser() u: AuthUser) {
    return this.attempts.view(await this.attempts.owned(u.id, id));
  }

  @Patch(':id/answers')
  async save(@Param('id') id: string, @Body() body: unknown, @CurrentUser() u: AuthUser) {
    const d = parse(
      z.object({
        answers: z.array(z.object({ question_id: ID, value: z.union([z.string().max(200), z.array(z.string().max(50)).max(10)]).nullable() })).max(100).optional(),
        writing: z.array(z.object({ task_id: ID, text: z.string().max(20_000) })).max(2).optional(),
        client_seq: z.number().int().min(1),
      }),
      body,
    );
    return this.attempts.save(await this.attempts.owned(u.id, id), d);
  }

  @Post(':id/sections/:skill/finish') @HttpCode(200)
  async finish(@Param('id') id: string, @Param('skill') skill: string, @CurrentUser() u: AuthUser) {
    return this.attempts.finishSection(await this.attempts.owned(u.id, id), parse(SKILL, skill));
  }

  /** Viết tay: tối đa 4 ảnh/task → job OCR (Claude Haiku 5.5). Văn bản đọc được đưa vào ô soạn thảo để người học sửa trước khi nộp. */
  @Post(':id/writing/:taskId/handwriting') @HttpCode(202)
  async handwriting(@Param('id') id: string, @Param('taskId') taskId: string, @Body() body: unknown, @CurrentUser() u: AuthUser) {
    const d = parse(z.object({ upload_ids: z.array(ID).min(1).max(4) }), body);
    const a = await this.attempts.owned(u.id, id);
    if (a.status !== 'IN_PROGRESS' || (a.currentSkill ?? a.skill) !== 'WRITING') throw new AppError(409, 'ATTEMPT_CLOSED', 'Bài làm đã đóng');
    const part = await this.prisma.examPart.findFirst({ where: { id: taskId, section: { skill: 'WRITING' } } });
    if (!a.partIds.includes(taskId) || !part) throw Errors.notFound();
    await this.rl.consume(`ocr:${u.id}`, 20, 3600, 'Bạn đã gửi ảnh quá nhiều lần. Vui lòng thử lại sau.');
    for (const up of d.upload_ids) await this.uploads.own(u.id, up, 'HANDWRITING');
    await this.prisma.writingAnswer.upsert({
      where: { attemptId_partId: { attemptId: a.id, partId: taskId } },
      create: { attemptId: a.id, partId: taskId, handwritingUploadIds: d.upload_ids, ocrStatus: 'PENDING' },
      update: { handwritingUploadIds: d.upload_ids, ocrStatus: 'PENDING', ocrText: null, ocrConfidence: null },
    });
    const jobId = newId();
    await this.prisma.aiJob.create({ data: { id: jobId, type: 'AI_OCR', attemptId: a.id, refId: taskId } });
    await this.queue.enqueueAi(jobId);
    return { ocr_job_id: jobId };
  }

  @Get(':id/writing/:taskId/handwriting')
  async ocrStatus(@Param('id') id: string, @Param('taskId') taskId: string, @CurrentUser() u: AuthUser) {
    const a = await this.attempts.owned(u.id, id);
    const w = await this.prisma.writingAnswer.findUnique({ where: { attemptId_partId: { attemptId: a.id, partId: taskId } } });
    if (!w) throw Errors.notFound();
    return { status: w.ocrStatus, text: w.ocrText, confidence: w.ocrConfidence };
  }

  /** Speaking (chế độ RECORDED): ghi lại đè bản cũ cho tới khi nộp. */
  @Put(':id/speaking/:questionId/recording')
  async recording(@Param('id') id: string, @Param('questionId') qid: string, @Body() body: unknown, @CurrentUser() u: AuthUser) {
    const d = parse(z.object({ upload_id: ID, duration_ms: z.number().int().min(0).max(10 * 60_000) }), body);
    const a = await this.attempts.owned(u.id, id);
    if (a.status !== 'IN_PROGRESS' || (a.currentSkill ?? a.skill) !== 'SPEAKING') throw new AppError(409, 'ATTEMPT_CLOSED', 'Bài làm đã đóng');
    const q = await this.prisma.question.findFirst({ where: { id: qid, group: { type: 'SPEAKING_QUESTION', partId: { in: a.partIds } } } });
    if (!q) throw Errors.notFound();
    await this.uploads.own(u.id, d.upload_id, 'SPEAKING_ANSWER');
    await this.prisma.speakingRecording.upsert({
      where: { attemptId_questionId: { attemptId: a.id, questionId: qid } },
      create: { attemptId: a.id, questionId: qid, uploadId: d.upload_id, durationMs: d.duration_ms },
      update: { uploadId: d.upload_id, durationMs: d.duration_ms, transcript: null, words: undefined },
    });
    return { question_id: qid, upload_id: d.upload_id, duration_ms: d.duration_ms };
  }

  /** MD05 → MD06. Cần Idempotency-Key; nộp lại trả trạng thái hiện tại. */
  @Post(':id/submit') @HttpCode(202)
  async submit(@Param('id') id: string, @Headers('idempotency-key') key: string | undefined, @CurrentUser() u: AuthUser) {
    if (!key || key.length > 100) throw Errors.validation({ 'Idempotency-Key': 'Thiếu Idempotency-Key' });
    const a = await this.attempts.owned(u.id, id);
    if (a.mode === 'FULL_TEST' && a.status === 'IN_PROGRESS' && a.currentSkill !== 'SPEAKING') return this.attempts.finishSection(a, a.currentSkill!);
    return this.attempts.submit(a, 'USER');
  }

  @Delete(':id') @HttpCode(204)
  async cancel(@Param('id') id: string, @CurrentUser() u: AuthUser) {
    await this.attempts.cancel(await this.attempts.owned(u.id, id));
  }

  /** Kết quả (SCR34, SCR25). */
  @Get(':id/result')
  async result(@Param('id') id: string, @CurrentUser() u: AuthUser) {
    return this.results.result(await this.attempts.owned(u.id, id));
  }
}
