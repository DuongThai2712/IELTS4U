import { Injectable, Logger } from '@nestjs/common';
import { Prisma, type Attempt, type AttemptMode, type Skill } from '@prisma/client';
import { AppError, Errors } from '../common/errors';
import { newId } from '../common/crypto';
import { PrismaService } from '../infra/prisma.service';
import { QueueService } from '../infra/queue.service';
import { StorageService } from '../infra/storage.service';
import { partPublic, type PartFull } from './exam-view';
import { bandFromRaw, isCorrect, overallBand, type AnswerKey } from './scoring';

export const SKILL_ORDER: Skill[] = ['LISTENING', 'READING', 'WRITING', 'SPEAKING'];
const partInclude = { groups: { include: { questions: true } } } as const;
const GRACE_MS = 5_000;

export interface StartInput { exam_id: string; mode: AttemptMode; skill?: Skill; part_ids?: string[]; time_limit_minutes?: number | null }

@Injectable()
export class AttemptsService {
  private readonly log = new Logger(AttemptsService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly queue: QueueService,
  ) {}

  async owned(userId: string, id: string): Promise<Attempt> {
    const a = await this.prisma.attempt.findUnique({ where: { id } });
    if (!a || a.userId !== userId) throw Errors.notFound();
    return a;
  }

  private open(a: Attempt) {
    if (a.status !== 'IN_PROGRESS') throw new AppError(409, 'ATTEMPT_CLOSED', 'Bài làm đã đóng');
    if (a.deadlineAt && a.deadlineAt.getTime() + GRACE_MS < Date.now()) throw new AppError(409, 'ATTEMPT_CLOSED', 'Đã hết giờ làm bài');
  }

  /** POST /attempts (docs/02 mục 4.3). */
  async start(userId: string, d: StartInput) {
    const exam = await this.prisma.exam.findFirst({ where: { id: d.exam_id, status: 'PUBLISHED' }, include: { sections: { include: { parts: { select: { id: true } } } } } });
    if (!exam) throw Errors.notFound();
    const skill = d.mode === 'FULL_TEST' ? null : d.skill;
    if (d.mode !== 'FULL_TEST' && !skill) throw Errors.validation({ skill: 'Vui lòng chọn kỹ năng' });
    if (d.mode === 'FULL_TEST' && SKILL_ORDER.some((s) => !exam.sections.some((x) => x.skill === s))) throw new AppError(409, 'EXAM_INCOMPLETE', 'Đề chưa đủ 4 kỹ năng để làm Full Test');

    const existing = await this.prisma.attempt.findFirst({ where: { userId, examId: exam.id, mode: d.mode, skill, status: 'IN_PROGRESS' }, select: { id: true } });
    if (existing) throw new AppError(409, 'ATTEMPT_IN_PROGRESS', 'Bạn đang có một lượt làm dở', { attempt_id: existing.id });

    let partIds: string[] = [];
    let limit: number | null = null;
    const now = Date.now();
    if (skill) {
      const sec = exam.sections.find((s) => s.skill === skill);
      if (!sec) throw Errors.validation({ skill: 'Đề không có kỹ năng này' });
      const all = sec.parts.map((p) => p.id);
      if (d.mode === 'PRACTICE' && d.part_ids?.length) {
        if (d.part_ids.some((p) => !all.includes(p))) throw Errors.validation({ part_ids: 'Phần thi không hợp lệ' });
        partIds = all.filter((p) => d.part_ids!.includes(p));
      } else partIds = all;
      // SIMULATION: thời lượng chuẩn do server áp; PRACTICE: null = "No limit".
      limit = d.mode === 'SIMULATION' ? sec.durationMinutes : (d.time_limit_minutes ?? null);
    } else {
      partIds = exam.sections.flatMap((s) => s.parts.map((p) => p.id));
      limit = exam.sections.find((s) => s.skill === 'LISTENING')!.durationMinutes;
    }

    const a = await this.prisma.$transaction(async (tx) => {
      const created = await tx.attempt.create({
        data: { id: newId(), userId, examId: exam.id, mode: d.mode, skill, partIds, timeLimitMinutes: limit, currentSkill: skill ?? 'LISTENING', deadlineAt: limit ? new Date(now + limit * 60_000) : null },
      });
      await tx.exam.update({ where: { id: exam.id }, data: { attemptCount: { increment: 1 } } });
      return created;
    });
    return this.view(a);
  }

  /** Nạp bài đang làm: đề (không đáp án) của kỹ năng hiện tại, câu trả lời đã lưu, thời gian còn lại. */
  async view(a: Attempt) {
    const skill = a.currentSkill ?? a.skill!;
    const section = await this.prisma.examSection.findUnique({ where: { examId_skill: { examId: a.examId, skill } }, include: { parts: { where: { id: { in: a.partIds } }, orderBy: { order: 'asc' }, include: partInclude } } });
    if (!section) throw Errors.notFound();
    const keys = section.parts.map((p) => (p.stimulus as Record<string, unknown>)?.imageKey).filter((k): k is string => typeof k === 'string');
    const urls: Record<string, string> = {};
    for (const k of keys) urls[k] = (await this.storage.signedUrl(k, k.endsWith('.png') ? 'image/png' : 'image/jpeg', 3 * 3600)).url;
    const [answers, writing, recordings, exam] = await Promise.all([
      this.prisma.attemptAnswer.findMany({ where: { attemptId: a.id } }),
      this.prisma.writingAnswer.findMany({ where: { attemptId: a.id } }),
      this.prisma.speakingRecording.findMany({ where: { attemptId: a.id } }),
      this.prisma.exam.findUnique({ where: { id: a.examId }, select: { title: true } }),
    ]);
    const audio = skill === 'LISTENING' && section.audioKey ? await this.storage.signedUrl(section.audioKey, 'audio/mpeg', 3 * 3600) : null;
    return {
      attempt_id: a.id,
      exam_id: a.examId,
      exam_title: exam?.title ?? '',
      mode: a.mode,
      skill: a.skill,
      current_skill: skill,
      finished_skills: a.finishedSkills,
      status: a.status,
      started_at: a.startedAt.toISOString(),
      deadline_at: a.deadlineAt?.toISOString() ?? null,
      server_time: new Date().toISOString(),
      client_seq: a.clientSeq,
      section: {
        skill,
        duration_minutes: section.durationMinutes,
        // SIMULATION / FULL_TEST: Listening phát audio 1 lần, không tua (như Inspera).
        audio: audio ? { file_url: audio.url, single_play: a.mode !== 'PRACTICE' } : null,
        parts: section.parts.map((p) => partPublic(p as PartFull, urls)),
      },
      answers: answers.map((x) => ({ question_id: x.questionId, value: x.value })),
      writing: writing.map((w) => ({ task_id: w.partId, text: w.text, ocr_status: w.ocrStatus })),
      recordings: recordings.map((r) => ({ question_id: r.questionId, upload_id: r.uploadId, duration_ms: r.durationMs })),
    };
  }

  private async questionIds(a: Attempt) {
    const qs = await this.prisma.question.findMany({ where: { group: { partId: { in: a.partIds } } }, select: { id: true, group: { select: { type: true, part: { select: { id: true, section: { select: { skill: true } } } } } } } });
    return new Map(qs.map((q) => [q.id, { type: q.group.type, partId: q.group.part.id, skill: q.group.part.section.skill }]));
  }

  /** PATCH /attempts/{id}/answers — tự lưu; client_seq cũ hơn bị bỏ qua. */
  async save(a: Attempt, d: { answers?: { question_id: string; value: string | string[] | null }[]; writing?: { task_id: string; text: string }[]; client_seq: number }) {
    this.open(a);
    const skill = a.currentSkill ?? a.skill!;
    const upd = await this.prisma.attempt.updateMany({ where: { id: a.id, clientSeq: { lt: d.client_seq }, status: 'IN_PROGRESS' }, data: { clientSeq: d.client_seq } });
    if (!upd.count) return { saved: false, client_seq: a.clientSeq };
    const qmap = await this.questionIds(a);
    const ops: Prisma.PrismaPromise<unknown>[] = [];
    for (const x of d.answers ?? []) {
      const q = qmap.get(x.question_id);
      if (!q || q.skill !== skill || q.type === 'WRITING_TASK' || q.type === 'SPEAKING_QUESTION') continue;
      if (x.value === null || (typeof x.value === 'string' && !x.value.trim()) || (Array.isArray(x.value) && !x.value.length)) {
        ops.push(this.prisma.attemptAnswer.deleteMany({ where: { attemptId: a.id, questionId: x.question_id } }));
      } else {
        ops.push(this.prisma.attemptAnswer.upsert({ where: { attemptId_questionId: { attemptId: a.id, questionId: x.question_id } }, create: { attemptId: a.id, questionId: x.question_id, value: x.value }, update: { value: x.value } }));
      }
    }
    if (d.writing?.length) {
      if (skill !== 'WRITING') throw Errors.validation({ writing: 'Không phải phần Writing' });
      const parts = new Set((await this.prisma.examPart.findMany({ where: { id: { in: a.partIds }, section: { skill: 'WRITING' } }, select: { id: true } })).map((p) => p.id));
      for (const w of d.writing) {
        if (!parts.has(w.task_id)) continue;
        ops.push(this.prisma.writingAnswer.upsert({ where: { attemptId_partId: { attemptId: a.id, partId: w.task_id } }, create: { attemptId: a.id, partId: w.task_id, text: w.text }, update: { text: w.text } }));
      }
    }
    await this.prisma.$transaction(ops);
    return { saved: true, client_seq: d.client_seq };
  }

  /** FULL_TEST: khóa kỹ năng hiện tại, chuyển sang kỹ năng tiếp theo; hết kỹ năng thì nộp. */
  async finishSection(a: Attempt, skill: Skill, by: 'USER' | 'TIMER' = 'USER') {
    if (a.mode !== 'FULL_TEST') throw Errors.validation({ skill: 'Chỉ dùng cho Full Test' });
    if (a.status !== 'IN_PROGRESS' || a.currentSkill !== skill) throw new AppError(409, 'ATTEMPT_CLOSED', 'Kỹ năng này đã kết thúc');
    const next = SKILL_ORDER[SKILL_ORDER.indexOf(skill) + 1];
    if (!next) return this.submit(a, by);
    const sec = await this.prisma.examSection.findUniqueOrThrow({ where: { examId_skill: { examId: a.examId, skill: next } } });
    const u = await this.prisma.attempt.update({ where: { id: a.id }, data: { finishedSkills: { push: skill }, currentSkill: next, timeLimitMinutes: sec.durationMinutes, deadlineAt: new Date(Date.now() + sec.durationMinutes * 60_000) } });
    return this.view(u);
  }

  /** Nộp bài: chấm L/R ngay; Writing/Speaking tạo job AI. Gọi lại khi đã nộp thì trả trạng thái hiện tại (idempotent). */
  async submit(a: Attempt, by: 'USER' | 'TIMER' = 'USER') {
    if (a.status !== 'IN_PROGRESS') return { attempt_id: a.id, status: a.status };
    const locked = await this.prisma.attempt.updateMany({ where: { id: a.id, status: 'IN_PROGRESS' }, data: { status: 'GRADING', submittedAt: new Date(), submittedBy: by, finishedSkills: a.mode === 'FULL_TEST' && a.currentSkill ? { push: a.currentSkill } : undefined } });
    if (!locked.count) {
      const cur = await this.prisma.attempt.findUniqueOrThrow({ where: { id: a.id } });
      return { attempt_id: a.id, status: cur.status };
    }
    const skills = a.mode === 'FULL_TEST' ? SKILL_ORDER : [a.skill!];
    const parts = await this.prisma.examPart.findMany({ where: { id: { in: a.partIds } }, include: { ...partInclude, section: { select: { skill: true } } } });
    const answers = new Map((await this.prisma.attemptAnswer.findMany({ where: { attemptId: a.id } })).map((x) => [x.questionId, x.value]));
    const jobs: { id: string; type: 'AI_GRADE_WRITING' | 'AI_STT'; refId: string }[] = [];

    for (const skill of skills) {
      const ps = parts.filter((p) => p.section.skill === skill);
      if (skill === 'LISTENING' || skill === 'READING') {
        const qs = ps.flatMap((p) => p.groups.flatMap((g) => g.questions.map((q) => ({ q, type: g.type }))));
        let correct = 0;
        for (const { q, type } of qs) {
          const ok = isCorrect(type, q.answerKey as AnswerKey | null, answers.get(q.id), q.wordLimit);
          if (ok) correct++;
          if (answers.has(q.id)) await this.prisma.attemptAnswer.update({ where: { attemptId_questionId: { attemptId: a.id, questionId: q.id } }, data: { correct: ok } });
        }
        await this.prisma.skillResult.create({ data: { attemptId: a.id, skill, correct, total: qs.length, band: bandFromRaw(skill, correct, qs.length) } });
      } else if (skill === 'WRITING') {
        for (const p of ps) jobs.push({ id: newId(), type: 'AI_GRADE_WRITING', refId: p.id });
      } else {
        const recs = await this.prisma.speakingRecording.findMany({ where: { attemptId: a.id } });
        for (const r of recs) jobs.push({ id: newId(), type: 'AI_STT', refId: r.questionId });
        if (!recs.length) await this.prisma.skillResult.create({ data: { attemptId: a.id, skill, band: 0, aiGenerated: false, feedback: { comment: 'Không có bản ghi âm nào được nộp.' } } });
      }
    }
    if (jobs.length) {
      await this.prisma.aiJob.createMany({ data: jobs.map((j) => ({ id: j.id, type: j.type, attemptId: a.id, refId: j.refId })) });
      for (const j of jobs) await this.queue.enqueueAi(j.id);
      return { attempt_id: a.id, status: 'GRADING' as const };
    }
    return { attempt_id: a.id, status: await this.finalize(a.id) };
  }

  /** Khi mọi kỹ năng đã có kết quả: tính band tổng, chuyển GRADED (hoặc AI_FAILED nếu có job lỗi). */
  async finalize(attemptId: string): Promise<'GRADING' | 'GRADED' | 'AI_FAILED'> {
    const a = await this.prisma.attempt.findUniqueOrThrow({ where: { id: attemptId }, include: { results: true, aiJobs: true } });
    if (a.status !== 'GRADING') return a.status as 'GRADED' | 'AI_FAILED';
    if (a.aiJobs.some((j) => j.status === 'FAILED')) {
      await this.prisma.attempt.update({ where: { id: attemptId }, data: { status: 'AI_FAILED' } });
      return 'AI_FAILED';
    }
    const skills = a.mode === 'FULL_TEST' ? SKILL_ORDER : [a.skill!];
    if (!skills.every((s) => a.results.some((r) => r.skill === s))) return 'GRADING';
    const bands = skills.map((s) => Number(a.results.find((r) => r.skill === s)!.band ?? 0));
    await this.prisma.attempt.update({ where: { id: attemptId }, data: { status: 'GRADED', bandOverall: a.mode === 'FULL_TEST' ? overallBand(bands) : bands[0] } });
    return 'GRADED';
  }

  async cancel(a: Attempt) {
    if (a.status !== 'IN_PROGRESS') throw new AppError(409, 'ATTEMPT_CLOSED', 'Chỉ hủy được bài đang làm');
    await this.prisma.attempt.update({ where: { id: a.id }, data: { status: 'CANCELLED' } });
  }

  /** Job định kỳ: hết giờ thì tự nộp với câu trả lời đã lưu gần nhất (submitted_by = TIMER). */
  async sweepExpired(): Promise<number> {
    const due = await this.prisma.attempt.findMany({ where: { status: 'IN_PROGRESS', deadlineAt: { lt: new Date(Date.now() - GRACE_MS) } }, take: 100 });
    for (const a of due) {
      try {
        if (a.mode === 'FULL_TEST' && a.currentSkill) await this.finishSection(a, a.currentSkill, 'TIMER');
        else await this.submit(a, 'TIMER');
      } catch (e) {
        this.log.warn(`Tự nộp ${a.id} lỗi: ${(e as Error).message}`);
      }
    }
    return due.length;
  }
}
