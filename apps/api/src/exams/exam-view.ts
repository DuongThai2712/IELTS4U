import type { ExamPart, Question, QuestionGroup } from '@prisma/client';

export type PartFull = ExamPart & { groups: (QuestionGroup & { questions: Question[] })[] };

/** Đề KHÔNG kèm đáp án — dùng cho học viên khi đang làm bài. */
export function partPublic(p: PartFull, urls: Record<string, string>) {
  const st = (p.stimulus ?? {}) as Record<string, unknown>;
  const imageKey = typeof st.imageKey === 'string' ? st.imageKey : undefined;
  const { imageKey: _drop, ...stimulus } = st;
  return {
    id: p.id,
    order: p.order,
    title: p.title,
    stimulus: { ...stimulus, ...(imageKey ? { image_url: urls[imageKey] ?? null } : {}) },
    timing: p.timing ?? null,
    groups: [...p.groups]
      .sort((a, b) => a.order - b.order)
      .map((g) => ({
        id: g.id,
        order: g.order,
        instructions: g.instructions,
        type: g.type,
        options: g.options ?? null,
        questions: [...g.questions]
          .sort((a, b) => a.number - b.number)
          .map((q) => ({ id: q.id, number: q.number, prompt: q.prompt, options: q.options ?? null, word_limit: q.wordLimit })),
      })),
  };
}

export const questionCount = (parts: PartFull[]) => parts.reduce((n, p) => n + p.groups.reduce((m, g) => m + g.questions.length, 0), 0);
