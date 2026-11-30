export type Skill = 'LISTENING' | 'READING' | 'WRITING' | 'SPEAKING';
export type Source = 'CAMBRIDGE_IELTS' | 'CAMBRIDGE_PRACTICE_PLUS' | 'IELTS_TRAINER' | 'ACTUAL_TEST';
export type MyStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';

export interface SkillInfo { skill: Skill; duration_minutes: number; questions: number; parts: { id: string; order: number; title: string; questions: number }[] }
export interface ExamSummary {
  id: string;
  title: string;
  source: Source;
  cover_url: string | null;
  rating_avg: number | null;
  rating_count: number;
  attempt_count: number;
  published_at: string | null;
  skills: SkillInfo[];
  status?: MyStatus;
  my_progress_percent?: number;
}

/** DD01 — nhãn nguồn đề đúng chữ Figma. */
export const SOURCES: [Source | '', string][] = [
  ['', 'Tất cả'],
  ['CAMBRIDGE_IELTS', 'Cambridge IELTS'],
  ['CAMBRIDGE_PRACTICE_PLUS', 'Cambridge Practice Test Plus'],
  ['IELTS_TRAINER', 'IELTS Trainer'],
  ['ACTUAL_TEST', 'Actual Test'],
];
/** DD02 */
export const STATUSES: [MyStatus | '', string][] = [
  ['', 'Tất cả'],
  ['NOT_STARTED', 'Chưa làm'],
  ['IN_PROGRESS', 'Đang làm'],
  ['COMPLETED', 'Đã hoàn thành'],
];
/** DD03 */
export const SORTS: [string, string][] = [
  ['newest', 'Mới nhất'],
  ['oldest', 'Cũ nhất'],
  ['title_asc', 'Tên đề A - Z'],
  ['title_desc', 'Tên đề Z - A'],
];

export const SKILL_LABEL: Record<Skill, string> = { LISTENING: 'Listening', READING: 'Reading', WRITING: 'Writing', SPEAKING: 'Speaking' };
export const SKILL_ICON: Record<Skill, string> = { LISTENING: '/figma/m1/ic-headphone.svg', READING: '/figma/m1/ic-open-book.svg', WRITING: '/figma/m1/ic-writing-hand.svg', SPEAKING: '/figma/m1/ic-speaking-head.svg' };

/** "40 questions" / "2 Tasks" / "3 Parts" như thẻ đề SCR21. */
export function skillCount(s: SkillInfo): string {
  if (s.skill === 'WRITING') return `${s.parts.length} Tasks`;
  if (s.skill === 'SPEAKING') return `${s.parts.length} Parts`;
  return `${s.questions} questions`;
}

/** Tiêu đề đề thi xuống dòng trước "Test N" như Figma ("CAMBRIDGE IELTS 18" / "Test 1"). */
export function splitTitle(title: string): [string, string] {
  const m = title.match(/^(.*?)[\s–-]*(Test\s*\d+.*)$/i);
  return m ? [m[1].trim().toUpperCase(), m[2]] : [title.toUpperCase(), ''];
}
