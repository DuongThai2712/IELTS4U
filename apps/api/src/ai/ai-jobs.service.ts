import { Injectable, Logger } from '@nestjs/common';
import type { AiJob, Prisma } from '@prisma/client';
import { PrismaService } from '../infra/prisma.service';
import { QueueService } from '../infra/queue.service';
import { StorageService } from '../infra/storage.service';
import { AttemptsService } from '../exams/attempts.service';
import { overallBand } from '../exams/scoring';
import { ClaudeService, PermanentAiError, type Img } from './claude.service';
import { SttService } from './stt.service';

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
/** Điểm 1 task Writing = trung bình 4 tiêu chí, làm tròn XUỐNG tới 0.5 (cách chấm Writing của IELTS). */
const floorHalf = (x: number) => Math.floor(x * 2 + 1e-9) / 2;
const words = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);

/** Xử lý job AI (docs/02 mục 10.2). Mỗi job lưu model_version và usage để kiểm toán / chấm lại; điểm AI luôn kèm ai_generated. */
@Injectable()
export class AiJobsService {
  private readonly log = new Logger(AiJobsService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly queue: QueueService,
    private readonly attempts: AttemptsService,
    private readonly claude: ClaudeService,
    private readonly stt: SttService,
  ) {}

  private async img(uploadId: string): Promise<Img> {
    const u = await this.prisma.upload.findUniqueOrThrow({ where: { id: uploadId } });
    return { data: await this.storage.get(u.storageKey), mime: u.mime as Img['mime'] };
  }

  /** Chạy 1 job. Ném lỗi để BullMQ thử lại; PermanentAiError thì đánh dấu lỗi luôn. */
  async run(id: string, attemptNo: number, maxAttempts: number): Promise<void> {
    const job = await this.prisma.aiJob.findUnique({ where: { id } });
    if (!job || job.status === 'DONE') return;
    await this.prisma.aiJob.update({ where: { id }, data: { status: 'RUNNING', tries: { increment: 1 } } });
    let output: unknown;
    try {
      const r = await this.exec(job);
      output = r.output;
      await this.prisma.aiJob.update({ where: { id }, data: { status: 'DONE', output: r.output as Prisma.InputJsonValue, usage: (r.usage ?? undefined) as Prisma.InputJsonValue, modelVersion: r.model, finishedAt: new Date(), error: null } });
    } catch (e) {
      const err = e as Error;
      const last = e instanceof PermanentAiError || attemptNo >= maxAttempts;
      this.log.warn(`Job ${job.type} ${id} lỗi (lần ${attemptNo}/${maxAttempts}): ${err.message}`);
      await this.prisma.aiJob.update({ where: { id }, data: { status: last ? 'FAILED' : 'QUEUED', error: err.message.slice(0, 500), finishedAt: last ? new Date() : null } });
      if (last) {
        await this.failed(job);
        return;
      }
      throw err;
    }
    // Bước sau là idempotent; lỗi ở đây không chạy lại AI (tránh tốn phí), chỉ ghi log.
    await this.after({ ...job, output: output as Prisma.JsonValue }).catch((e: Error) => this.log.error(`Hậu xử lý job ${id} lỗi: ${e.message}`));
  }

  private async exec(job: AiJob): Promise<{ output: unknown; usage?: unknown; model: string }> {
    switch (job.type) {
      case 'AI_OCR': {
        const w = await this.prisma.writingAnswer.findUniqueOrThrow({ where: { attemptId_partId: { attemptId: job.attemptId!, partId: job.refId! } } });
        const r = await this.claude.ocr(await Promise.all(w.handwritingUploadIds.map((u) => this.img(u))));
        return { output: r.out, usage: r.usage, model: r.model };
      }
      case 'AI_STT': {
        const rec = await this.prisma.speakingRecording.findUniqueOrThrow({ where: { attemptId_questionId: { attemptId: job.attemptId!, questionId: job.refId! } } });
        const up = await this.prisma.upload.findUniqueOrThrow({ where: { id: rec.uploadId } });
        const t = await this.stt.transcribe(await this.storage.get(up.storageKey), up.mime);
        return { output: t, usage: { audio_seconds: t.audio_seconds }, model: t.provider };
      }
      case 'AI_GRADE_WRITING': {
        const part = await this.prisma.examPart.findUniqueOrThrow({ where: { id: job.refId! } });
        const st = (part.stimulus ?? {}) as { prompt?: string; imageKey?: string };
        const w = await this.prisma.writingAnswer.findUnique({ where: { attemptId_partId: { attemptId: job.attemptId!, partId: part.id } } });
        const text = w?.text ?? '';
        if (!text.trim()) return { output: { band: 0, criteria: null, word_count: 0, strengths: [], improvements: ['Bạn chưa viết bài cho task này.'], suggestions: [] }, model: 'none' };
        const image = st.imageKey ? { data: await this.storage.get(st.imageKey), mime: (st.imageKey.endsWith('.png') ? 'image/png' : 'image/jpeg') as Img['mime'] } : undefined;
        const r = await this.claude.gradeWriting({ number: part.order === 1 ? 1 : 2, prompt: st.prompt ?? part.title, image, text });
        const c = r.out.criteria;
        return { output: { ...r.out, word_count: words(text), band: floorHalf(avg([c.task.band, c.coherence.band, c.lexical.band, c.grammar.band])) }, usage: r.usage, model: r.model };
      }
      case 'AI_GRADE_SPEAKING': {
        const a = await this.prisma.attempt.findUniqueOrThrow({ where: { id: job.attemptId! } });
        const parts = await this.prisma.examPart.findMany({ where: { id: { in: a.partIds }, section: { skill: 'SPEAKING' } }, orderBy: { order: 'asc' }, include: { groups: { orderBy: { order: 'asc' }, include: { questions: { orderBy: { number: 'asc' } } } } } });
        const recs = new Map((await this.prisma.speakingRecording.findMany({ where: { attemptId: a.id } })).map((r) => [r.questionId, r]));
        const input = parts.map((p) => ({
          order: p.order,
          title: p.title,
          questions: p.groups.flatMap((g) => g.questions).map((q) => {
            const r = recs.get(q.id);
            const ws = (r?.words ?? []) as { conf: number }[];
            return { prompt: q.prompt, transcript: r?.transcript ?? '', seconds: Math.round((r?.durationMs ?? 0) / 1000), confidence: ws.length ? Math.round(avg(ws.map((w) => w.conf)) * 100) / 100 : null };
          }),
        }));
        const r = await this.claude.gradeSpeaking(input);
        const c = r.out.criteria;
        return { output: { ...r.out, band: overallBand([c.fluency.band, c.lexical.band, c.grammar.band, c.pronunciation.band]) }, usage: r.usage, model: r.model };
      }
    }
  }

  /** Bước tiếp theo sau khi 1 job xong. */
  private async after(job: AiJob) {
    const out = job.output as Record<string, unknown>;
    if (job.type === 'AI_OCR') {
      await this.prisma.writingAnswer.update({ where: { attemptId_partId: { attemptId: job.attemptId!, partId: job.refId! } }, data: { ocrStatus: 'DONE', ocrText: String(out.text ?? ''), ocrConfidence: Number(out.confidence ?? 0) } });
      return;
    }
    if (job.type === 'AI_STT') {
      await this.prisma.speakingRecording.update({ where: { attemptId_questionId: { attemptId: job.attemptId!, questionId: job.refId! } }, data: { transcript: String(out.transcript ?? ''), words: (out.words ?? []) as Prisma.InputJsonValue } });
      const pending = await this.prisma.aiJob.count({ where: { attemptId: job.attemptId, type: 'AI_STT', status: { not: 'DONE' } } });
      if (!pending) {
        const id = `spk_${job.attemptId}`;
        const r = await this.prisma.aiJob.createMany({ data: [{ id, type: 'AI_GRADE_SPEAKING', attemptId: job.attemptId }], skipDuplicates: true });
        if (r.count) await this.queue.enqueueAi(id);
      }
      return;
    }
    if (job.type === 'AI_GRADE_WRITING') {
      const all = await this.prisma.aiJob.findMany({ where: { attemptId: job.attemptId, type: 'AI_GRADE_WRITING' } });
      if (all.some((j) => j.status !== 'DONE')) return;
      const parts = await this.prisma.examPart.findMany({ where: { id: { in: all.map((j) => j.refId!) } } });
      // Writing: Task 2 tính gấp đôi Task 1.
      let sum = 0;
      let weight = 0;
      for (const j of all) {
        const w = parts.find((p) => p.id === j.refId)?.order === 1 ? 1 : 2;
        sum += Number((j.output as { band: number }).band) * w;
        weight += w;
      }
      const tasks = all.map((j) => ({ task_id: j.refId, band: (j.output as { band: number }).band }));
      await this.prisma.skillResult.createMany({ data: [{ attemptId: job.attemptId!, skill: 'WRITING', band: overallBand([sum / weight]), aiGenerated: true, feedback: { tasks } as Prisma.InputJsonValue }], skipDuplicates: true });
      await this.attempts.finalize(job.attemptId!);
      return;
    }
    if (job.type === 'AI_GRADE_SPEAKING') {
      const o = out as { band: number; criteria: unknown; per_part: unknown; comment: string; strengths: string[]; improvements: string[]; suggestions: string[] };
      await this.prisma.skillResult.createMany({ data: [{ attemptId: job.attemptId!, skill: 'SPEAKING', band: o.band, aiGenerated: true, criteria: o.criteria as Prisma.InputJsonValue, feedback: { per_part: o.per_part, comment: o.comment, strengths: o.strengths, improvements: o.improvements, suggestions: o.suggestions } as Prisma.InputJsonValue }], skipDuplicates: true });
      await this.attempts.finalize(job.attemptId!);
    }
  }

  private async failed(job: AiJob) {
    if (job.type === 'AI_OCR') {
      await this.prisma.writingAnswer.update({ where: { attemptId_partId: { attemptId: job.attemptId!, partId: job.refId! } }, data: { ocrStatus: 'FAILED' } });
      return;
    }
    if (job.attemptId) await this.attempts.finalize(job.attemptId);
  }
}
