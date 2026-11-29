import type { QuestionType } from '@prisma/client';

/** Bảng quy đổi số câu đúng /40 sang band (Listening; Reading Academic) — bảng chuẩn IELTS công bố. */
const LISTENING: [number, number][] = [[39, 9], [37, 8.5], [35, 8], [32, 7.5], [30, 7], [26, 6.5], [23, 6], [18, 5.5], [16, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [2, 2], [1, 1]];
const READING: [number, number][] = [[39, 9], [37, 8.5], [35, 8], [33, 7.5], [30, 7], [27, 6.5], [23, 6], [19, 5.5], [15, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [2, 2], [1, 1]];

/** Làm một phần đề (Practice) thì quy số câu đúng về thang 40 trước khi tra bảng. */
export function bandFromRaw(skill: 'LISTENING' | 'READING', correct: number, total: number): number {
  if (!total) return 0;
  const raw = Math.round((correct / total) * 40);
  for (const [min, band] of skill === 'LISTENING' ? LISTENING : READING) if (raw >= min) return band;
  return 0;
}

/** Band tổng = trung bình 4 kỹ năng, làm tròn theo quy tắc IELTS (.25 → .5, .75 → lên 1). */
export function overallBand(bands: number[]): number {
  return roundHalf(bands.reduce((a, b) => a + b, 0) / bands.length);
}
function roundHalf(x: number) {
  const f = x - Math.floor(x);
  if (f < 0.25) return Math.floor(x);
  if (f < 0.75) return Math.floor(x) + 0.5;
  return Math.floor(x) + 1;
}

/** Chuẩn hóa đáp án điền từ: bỏ khoảng trắng thừa, dấu câu đầu/cuối, không phân biệt hoa/thường. */
export const norm = (s: string) => s.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim().replace(/^[\s.,;:!?"'()]+|[\s.,;:!?"'()]+$/g, '');
const words = (s: string) => (norm(s) ? norm(s).split(' ').length : 0);

export type AnswerKey = { accept?: string[]; choice?: string; choices?: string[] };

/** Chấm 1 câu L/R. */
export function isCorrect(type: QuestionType, key: AnswerKey | null, value: unknown, wordLimit?: number | null): boolean {
  if (!key || value === null || value === undefined) return false;
  if (type === 'MCQ_MULTI') {
    if (!Array.isArray(value) || !key.choices) return false;
    const a = new Set(value.map((v) => norm(String(v))));
    const b = new Set(key.choices.map(norm));
    return a.size === b.size && [...a].every((x) => b.has(x));
  }
  const v = String(Array.isArray(value) ? value[0] ?? '' : value);
  if (!norm(v)) return false;
  if (key.choice !== undefined) return norm(v) === norm(key.choice);
  if (key.accept) {
    if (wordLimit && words(v) > wordLimit) return false;
    return key.accept.some((a) => norm(a) === norm(v));
  }
  return false;
}
