// Đề có cấu trúc (structured_content) — khớp App\Services\Content\StructuredContent ở server.
export type Skill = 'LISTENING' | 'READING' | 'WRITING' | 'SPEAKING';
export type QType = 'MCQ_SINGLE' | 'MCQ_MULTI' | 'TFNG' | 'YNNG' | 'MATCHING' | 'MATCHING_HEADINGS' | 'FORM_COMPLETION' | 'SENTENCE_COMPLETION' | 'SHORT_ANSWER' | 'LABELLING' | 'WRITING_TASK' | 'SPEAKING_QUESTION';
export interface AnswerKey { accept?: string[]; choice?: string; choices?: string[] }
export interface Q { number: number; prompt: string | null; options?: string[] | null; answer_key?: AnswerKey | null; word_limit?: number | null; ai_confidence?: number | null }
export interface Group { instructions: string; type: QType; options?: string[] | null; questions: Q[] }
export interface Part {
  title: string;
  stimulus?: { passage?: string | null; prompt?: string | null; image_upload_id?: string | null; cueCard?: { topic?: string | null; points?: string[] } | null } | null;
  timing?: { prepSeconds?: number | null; answerSeconds?: number | null } | null;
  groups: Group[];
}
export interface Section { skill: Skill; duration_minutes?: number | null; audio_upload_id?: string | null; parts: Part[] }
export interface SC { source?: string | null; sections: Section[] }

export const SKILLS: [Skill, string][] = [['LISTENING', 'Nghe'], ['READING', 'Đọc'], ['WRITING', 'Viết'], ['SPEAKING', 'Nói']];
export const DURATION: Record<Skill, number> = { LISTENING: 32, READING: 60, WRITING: 60, SPEAKING: 13 };
export const SOURCES: [string, string][] = [['CAMBRIDGE_IELTS', 'Cambridge IELTS'], ['CAMBRIDGE_PRACTICE_PLUS', 'Cambridge Practice Tests Plus'], ['IELTS_TRAINER', 'IELTS Trainer'], ['ACTUAL_TEST', 'Đề thi thật']];
export const PART_NAME: Record<Skill, string> = { LISTENING: 'Part', READING: 'Passage', WRITING: 'Task', SPEAKING: 'Part' };
export const QTYPES: Record<Skill, [QType, string][]> = {
  READING: [['TFNG', 'TRUE / FALSE / NOT GIVEN'], ['YNNG', 'YES / NO / NOT GIVEN'], ['MCQ_SINGLE', 'Trắc nghiệm 1 đáp án'], ['MCQ_MULTI', 'Trắc nghiệm nhiều đáp án'], ['MATCHING_HEADINGS', 'Nối tiêu đề (Matching headings)'], ['MATCHING', 'Nối thông tin (Matching)'], ['SENTENCE_COMPLETION', 'Hoàn thành câu (Sentence completion)'], ['SHORT_ANSWER', 'Trả lời ngắn'], ['FORM_COMPLETION', 'Hoàn thành bảng/ghi chú'], ['LABELLING', 'Ghi nhãn sơ đồ']],
  LISTENING: [['FORM_COMPLETION', 'Hoàn thành bảng/ghi chú'], ['MCQ_SINGLE', 'Trắc nghiệm 1 đáp án'], ['MCQ_MULTI', 'Trắc nghiệm nhiều đáp án'], ['MATCHING', 'Nối thông tin (Matching)'], ['SENTENCE_COMPLETION', 'Hoàn thành câu (Sentence completion)'], ['SHORT_ANSWER', 'Trả lời ngắn'], ['LABELLING', 'Ghi nhãn sơ đồ/bản đồ']],
  WRITING: [['WRITING_TASK', 'Bài viết']],
  SPEAKING: [['SPEAKING_QUESTION', 'Câu hỏi nói']],
};
/** Dạng câu chọn đáp án từ danh sách (đáp án = 1 lựa chọn). */
export const CHOICE: QType[] = ['MCQ_SINGLE', 'TFNG', 'YNNG', 'MATCHING', 'MATCHING_HEADINGS'];
export const OPTIONS_TYPES: QType[] = ['MCQ_SINGLE', 'MCQ_MULTI', 'MATCHING', 'MATCHING_HEADINGS'];
export const FIXED_OPTIONS: Partial<Record<QType, string[]>> = { TFNG: ['TRUE', 'FALSE', 'NOT GIVEN'], YNNG: ['YES', 'NO', 'NOT GIVEN'] };

export const hasKey = (k?: AnswerKey | null) => !!k && (!!k.accept?.length || (k.choice ?? '') !== '' || !!k.choices?.length);
export const keyText = (t: QType, k?: AnswerKey | null) => (!k ? '' : t === 'MCQ_MULTI' ? (k.choices ?? []).join(', ') : CHOICE.includes(t) ? k.choice ?? '' : (k.accept ?? []).join(' | '));
export const parseKey = (t: QType, v: string): AnswerKey | null => {
  const x = v.trim();
  if (!x) return null;
  if (t === 'MCQ_MULTI') return { choices: x.split(',').map((s) => s.trim()).filter(Boolean) };
  if (CHOICE.includes(t)) return { choice: x };
  return { accept: x.split('|').map((s) => s.trim()).filter(Boolean) };
};

export const questions = (s: Section) => s.parts.flatMap((p) => p.groups.flatMap((g) => g.questions.map((q) => ({ g, q }))));
/** Đánh lại số câu liên tục trong từng kỹ năng. */
export function renumber(sc: SC): SC {
  return {
    ...sc,
    sections: sc.sections.map((s) => {
      let n = 0;
      return { ...s, parts: s.parts.map((p) => ({ ...p, groups: p.groups.map((g) => ({ ...g, questions: g.questions.map((q) => ({ ...q, number: ++n })) })) })) };
    }),
  };
}

/** Bản sao phía trình duyệt của StructuredContent::checks (cập nhật ngay khi soạn). */
export function checks(type: 'EXAM' | 'QUESTION', sc: SC | null): { key: string; ok: boolean; label: string }[] {
  if (!sc || !sc.sections.length) return [{ key: 'structure', ok: false, label: 'Chưa có đề có cấu trúc' }];
  const out: { key: string; ok: boolean; label: string }[] = [];
  const name: Record<Skill, string> = { LISTENING: 'Listening', READING: 'Reading', WRITING: 'Writing', SPEAKING: 'Speaking' };
  for (const s of sc.sections) {
    const qs = questions(s);
    if (s.skill === 'LISTENING' || s.skill === 'READING') {
      const keyed = qs.filter((x) => hasKey(x.q.answer_key)).length;
      if (type === 'EXAM') out.push({ key: `${s.skill}.count`, ok: qs.length === 40, label: `${name[s.skill]}: đủ ${qs.length}/40 câu` });
      out.push({ key: `${s.skill}.keys`, ok: qs.length > 0 && keyed === qs.length, label: `${name[s.skill]}: ${keyed}/${qs.length} câu có đáp án` });
      const low = qs.filter((x) => x.q.ai_confidence != null && x.q.ai_confidence < 0.8).length;
      if (low) out.push({ key: `${s.skill}.ai`, ok: false, label: `${name[s.skill]}: ${low} câu AI tin cậy thấp chưa xác nhận` });
      if (s.skill === 'LISTENING' && type === 'EXAM') out.push({ key: 'LISTENING.audio', ok: !!s.audio_upload_id, label: 'Listening có tệp audio' });
    } else if (s.skill === 'WRITING') {
      out.push({ key: 'WRITING.prompt', ok: s.parts.every((p) => (p.stimulus?.prompt ?? '').trim() !== ''), label: 'Writing: mọi task có đề bài' });
    } else {
      out.push({ key: 'SPEAKING.questions', ok: qs.length > 0 && qs.every((x) => (x.q.prompt ?? '').trim() !== ''), label: 'Speaking: có câu hỏi cho mọi part' });
    }
    if (s.parts.some((p) => p.groups.some((g) => !g.instructions.trim()))) out.push({ key: `${s.skill}.instructions`, ok: false, label: 'Có yêu cầu đề bài cho mọi nhóm câu' });
  }
  return out;
}

export const emptyGroup = (skill: Skill): Group => ({ instructions: '', type: QTYPES[skill][0][0], options: null, questions: skill === 'WRITING' ? [] : [{ number: 0, prompt: '', answer_key: null }] });
export const emptyPart = (skill: Skill, i: number): Part => ({ title: `${PART_NAME[skill]} ${i}`, stimulus: {}, groups: skill === 'WRITING' ? [] : [emptyGroup(skill)] });
