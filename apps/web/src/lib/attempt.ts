import type { Skill } from './exams';

export interface QView { id: string; number: number; prompt: string; options: string[] | null; word_limit: number | null }
export interface GroupView { id: string; order: number; instructions: string; type: string; options: string[] | null; questions: QView[] }
export interface PartView {
  id: string;
  order: number;
  title: string;
  stimulus: { passage?: string; prompt?: string; image_url?: string | null; cueCard?: { topic: string; points: string[] } };
  timing: { prepSeconds: number; answerSeconds: number } | null;
  groups: GroupView[];
}
export interface AttemptView {
  attempt_id: string;
  exam_id: string;
  exam_title: string;
  mode: 'PRACTICE' | 'SIMULATION' | 'FULL_TEST';
  skill: Skill | null;
  current_skill: Skill;
  finished_skills: Skill[];
  status: string;
  started_at: string;
  deadline_at: string | null;
  server_time: string;
  client_seq: number;
  section: { skill: Skill; duration_minutes: number; audio: { file_url: string; single_play: boolean } | null; parts: PartView[] };
  answers: { question_id: string; value: string | string[] }[];
  writing: { task_id: string; text: string; ocr_status: string }[];
  recordings: { question_id: string; upload_id: string; duration_ms: number }[];
}

export const SKILL_COLOR: Record<Skill, string> = { LISTENING: '#26b3cc', READING: '#166534', WRITING: '#d97706', SPEAKING: '#9f1239' };
/** Nền nhạt cho ô số câu đang chọn (Figma: rgba(38,179,204,0.3) với Listening). */
export const SKILL_TINT: Record<Skill, string> = { LISTENING: 'rgba(38,179,204,0.3)', READING: 'rgba(22,101,52,0.3)', WRITING: 'rgba(217,119,6,0.3)', SPEAKING: 'rgba(159,18,57,0.3)' };

/** Phương án của câu trắc nghiệm theo dạng câu. */
export function choicesOf(type: string, q: QView, g: GroupView): string[] | null {
  if (type === 'TFNG') return ['TRUE', 'FALSE', 'NOT GIVEN'];
  if (type === 'YNNG') return ['YES', 'NO', 'NOT GIVEN'];
  if (['MCQ_SINGLE', 'MCQ_MULTI', 'MATCHING', 'MATCHING_HEADINGS'].includes(type)) return q.options ?? g.options ?? [];
  return null;
}

export interface ResultQ { number: number; your_answer: string | string[] | null; correct_answer: string | string[] | null; accepted: string[] | null; correct: boolean }
export interface Crit { band: number; comment: string }
export interface SkillResult {
  skill: Skill;
  band: number | null;
  correct: number | null;
  total: number | null;
  criteria: Record<string, Crit> | null;
  feedback: { comment?: string; strengths?: string[]; improvements?: string[]; suggestions?: string[]; per_part?: { part: number; band: number; comment?: string }[]; tasks?: { task_id: string; band: number }[] } | null;
  ai_generated: boolean;
  graded: boolean;
  parts?: { order: number; title: string; band?: number | null; questions: (ResultQ & { prompt?: string; duration_ms?: number | null; transcript?: string | null; audio_url?: string | null })[] }[];
  tasks?: { task_id: string; order: number; title: string; prompt: string | null; text: string; band: number | null; criteria: Record<string, Crit> | null; strengths: string[]; improvements: string[]; suggestions: string[] }[];
}
export interface AttemptResult {
  attempt_id: string;
  status: 'IN_PROGRESS' | 'GRADING' | 'GRADED' | 'AI_FAILED' | 'CANCELLED';
  mode: 'PRACTICE' | 'SIMULATION' | 'FULL_TEST';
  skill: Skill | null;
  exam: { id: string; title: string; source: string; cover_url: string | null; rating_avg: number | null; rating_count: number; attempt_count: number; published_at: string | null };
  started_at: string;
  submitted_at: string | null;
  duration_seconds: number | null;
  time_limit_seconds: number | null;
  band_overall: number | null;
  skills: SkillResult[];
}
export const fmtBand = (b: number | null | undefined) => (b === null || b === undefined ? '—' : b.toFixed(1));
export const hms = (sec: number | null) => (sec === null ? '—' : [Math.floor(sec / 3600), Math.floor((sec % 3600) / 60), sec % 60].map((x) => String(x).padStart(2, '0')).join(':'));
