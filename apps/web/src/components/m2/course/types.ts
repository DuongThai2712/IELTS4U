import type { CourseCard, LessonType } from '@/lib/content';

export interface LessonMeta {
  id: string; order: number; title: string; type: LessonType; duration_seconds: number | null; reading_minutes: number | null;
  card_count: number | null; question_count: number | null;
  video: { id: string; status: 'UPLOADING' | 'PROCESSING' | 'READY' | 'FAILED'; progress: number; name: string | null; size: number; duration_seconds: number | null } | null;
}
export interface ChapterNode { id: string; order: number; title: string; lessons: LessonMeta[] }
export interface CourseDetail extends CourseCard {
  description: string | null;
  learn_points: string[];
  open_revision_id: string | null;
  review: { reason_code: string | null; comment: string | null; at: string | null } | null;
  chapters: ChapterNode[];
}
export interface Question { id?: string; type: string; prompt: string; options?: string[] | null; answer_key: { accept?: string[]; choice?: string; choices?: string[] }; word_limit?: number | null; explanation?: string | null }
export interface Card { id?: string; front: string; phonetic?: string | null; back: string; example?: string | null; synonyms?: string[]; audio_upload_id?: string | null }
export interface LessonDetail extends LessonMeta {
  chapter_id: string; description: string | null; body_markdown: string | null;
  subtitle: { id: string; name: string | null } | null;
  attachments: { id: string; name: string | null; size: number; mime: string }[];
  exercise: { questions: Question[]; library: { id: string; title: string; type: string; status: string }[] } | null;
  cards: Card[] | null;
}

/** "12:40" từ số giây. */
export const clock = (sec: number | null | undefined) => {
  const v = Math.max(0, Math.round(sec ?? 0));
  const h = Math.floor(v / 3600);
  const m = Math.floor((v % 3600) / 60);
  const s = v % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
};
/** Thời lượng tổng: "6 giờ 20 phút" / "48 phút". */
export const span = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} giờ${min % 60 ? ` ${min % 60} phút` : ''}` : `${min} phút`);
export const lessonMinutes = (l: LessonMeta) => Math.round((l.duration_seconds ?? 0) / 60) + (l.reading_minutes ?? 0);

/** Đọc CSV đơn giản (có ngoặc kép), trả các dòng đã tách cột. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  const t = text.replace(/^﻿/, '');
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) {
      if (ch === '"' && t[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && t[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}
