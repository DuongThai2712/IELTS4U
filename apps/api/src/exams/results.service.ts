import { Injectable } from '@nestjs/common';
import type { Attempt } from '@prisma/client';
import { PrismaService } from '../infra/prisma.service';
import { StorageService } from '../infra/storage.service';
import type { AnswerKey } from './scoring';

const num = (d: unknown) => (d === null || d === undefined ? null : Number(d));

/** Dữ liệu cho SCR34 (tổng quan) và SCR25 (chi tiết từng kỹ năng). Đáp án đúng chỉ trả sau khi đã nộp. */
@Injectable()
export class ResultsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async result(a: Attempt) {
    const exam = await this.prisma.exam.findUniqueOrThrow({ where: { id: a.examId } });
    const base = {
      attempt_id: a.id,
      status: a.status,
      mode: a.mode,
      skill: a.skill,
      exam: { id: exam.id, title: exam.title, source: exam.source, cover_url: exam.coverKey ? (await this.storage.signedUrl(exam.coverKey, exam.coverKey.endsWith('.png') ? 'image/png' : 'image/jpeg', 3600)).url : null, rating_avg: exam.ratingCount ? Math.round((exam.ratingSum / exam.ratingCount) * 10) / 10 : null, rating_count: exam.ratingCount, attempt_count: exam.attemptCount, published_at: exam.publishedAt?.toISOString() ?? null },
      started_at: a.startedAt.toISOString(),
      submitted_at: a.submittedAt?.toISOString() ?? null,
      duration_seconds: a.submittedAt ? Math.round((a.submittedAt.getTime() - a.startedAt.getTime()) / 1000) : null,
      time_limit_seconds: a.timeLimitMinutes ? a.timeLimitMinutes * 60 : null,
      band_overall: num(a.bandOverall),
    };
    if (a.status === 'IN_PROGRESS' || a.status === 'CANCELLED') return { ...base, skills: [] };

    const [results, parts, answers, writing, recs, jobs] = await Promise.all([
      this.prisma.skillResult.findMany({ where: { attemptId: a.id } }),
      this.prisma.examPart.findMany({ where: { id: { in: a.partIds } }, orderBy: { order: 'asc' }, include: { section: { select: { skill: true } }, groups: { orderBy: { order: 'asc' }, include: { questions: { orderBy: { number: 'asc' } } } } } }),
      this.prisma.attemptAnswer.findMany({ where: { attemptId: a.id } }),
      this.prisma.writingAnswer.findMany({ where: { attemptId: a.id } }),
      this.prisma.speakingRecording.findMany({ where: { attemptId: a.id } }),
      this.prisma.aiJob.findMany({ where: { attemptId: a.id, status: 'DONE', type: { in: ['AI_GRADE_WRITING', 'AI_GRADE_SPEAKING'] } } }),
    ]);
    const ans = new Map(answers.map((x) => [x.questionId, x]));
    const skillsOrder = ['LISTENING', 'READING', 'WRITING', 'SPEAKING'] as const;
    const present = skillsOrder.filter((s) => parts.some((p) => p.section.skill === s));

    const skills = await Promise.all(
      present.map(async (skill) => {
        const r = results.find((x) => x.skill === skill);
        const ps = parts.filter((p) => p.section.skill === skill);
        const head = { skill, band: num(r?.band), correct: r?.correct ?? null, total: r?.total ?? null, criteria: r?.criteria ?? null, feedback: r?.feedback ?? null, ai_generated: r?.aiGenerated ?? false, graded: !!r };
        if (skill === 'LISTENING' || skill === 'READING') {
          return {
            ...head,
            parts: ps.map((p) => ({
              order: p.order,
              title: p.title,
              questions: p.groups.flatMap((g) =>
                g.questions.map((q) => {
                  const k = (q.answerKey ?? {}) as AnswerKey;
                  return { number: q.number, your_answer: ans.get(q.id)?.value ?? null, correct_answer: k.accept?.[0] ?? k.choice ?? k.choices ?? null, accepted: k.accept ?? null, correct: ans.get(q.id)?.correct ?? false };
                }),
              ),
            })),
          };
        }
        if (skill === 'WRITING') {
          return {
            ...head,
            tasks: ps.map((p) => {
              const out = jobs.find((j) => j.type === 'AI_GRADE_WRITING' && j.refId === p.id)?.output as Record<string, unknown> | undefined;
              return { task_id: p.id, order: p.order, title: p.title, prompt: (p.stimulus as Record<string, unknown>)?.prompt ?? null, text: writing.find((w) => w.partId === p.id)?.text ?? '', band: out ? num(out.band) : null, criteria: out?.criteria ?? null, strengths: out?.strengths ?? [], improvements: out?.improvements ?? [], suggestions: out?.suggestions ?? [] };
            }),
          };
        }
        const perPart = ((jobs.find((j) => j.type === 'AI_GRADE_SPEAKING')?.output as Record<string, unknown> | undefined)?.per_part ?? []) as { part: number; band: number; comment?: string }[];
        return {
          ...head,
          parts: await Promise.all(
            ps.map(async (p) => ({
              order: p.order,
              title: p.title,
              band: perPart.find((x) => x.part === p.order)?.band ?? null,
              questions: await Promise.all(
                p.groups.flatMap((g) => g.questions).map(async (q) => {
                  const rec = recs.find((x) => x.questionId === q.id);
                  const up = rec ? await this.prisma.upload.findUnique({ where: { id: rec.uploadId } }) : null;
                  return { number: q.number, prompt: q.prompt, duration_ms: rec?.durationMs ?? null, transcript: rec?.transcript ?? null, audio_url: up ? (await this.storage.signedUrl(up.storageKey, up.mime, 3600)).url : null };
                }),
              ),
            })),
          ),
        };
      }),
    );
    return { ...base, skills };
  }
}
