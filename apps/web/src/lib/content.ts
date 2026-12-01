// Module 2 — kiểu dữ liệu và nhãn dùng chung cho đóng góp / kiểm duyệt / thư viện.
export type ContentType = 'EXAM' | 'QUESTION' | 'SAMPLE_ANSWER' | 'POST' | 'COURSE';
export type ContentStatus = 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'REMOVED';
export type DisplayStatus = ContentStatus | 'SCHEDULED';
export type SkillCode = 'LISTENING' | 'READING' | 'WRITING' | 'SPEAKING';

export interface ContentRow {
  id: string;
  type: ContentType;
  title: string;
  skills: SkillCode[];
  status: ContentStatus;
  display_status: DisplayStatus;
  revision_of: string | null;
  author: { id: string; name: string; role: string } | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  updated_at: string;
  created_at: string;
  publish_at: string | null;
  usage_count: number;
  reject_reason_code: string | null;
  reject_comment: string | null;
  course_id: string | null;
}

export interface ContentDetail extends ContentRow {
  description: string | null;
  body: string | null;
  version: number;
  copyright_confirmed: boolean;
  reviewer_notes: string | null;
  structured_content: unknown;
  checks: { key: string; ok: boolean; label: string }[];
  attachments: { id: string; name: string | null; mime: string; size: number }[];
  exam_id: string | null;
  post_id: string | null;
  removed_reason: string | null;
  escalated?: boolean;
  locked_by: { id: string; name: string } | null;
  timeline: { action: string; actor: string | null; details: Record<string, unknown> | null; at: string }[];
}

/** Nhãn loại tài liệu (SCR29: Đề thi · Câu hỏi · Bài đăng · Bài mẫu · Khóa học). */
export const TYPE_LABEL: Record<ContentType, string> = { EXAM: 'Đề thi', QUESTION: 'Câu hỏi', POST: 'Bài đăng', SAMPLE_ANSWER: 'Bài mẫu', COURSE: 'Khóa học' };
export const STATUS_LABEL: Record<DisplayStatus, string> = { DRAFT: 'Nháp', PENDING: 'Chờ duyệt', APPROVED: 'Đã duyệt', REJECTED: 'Từ chối', REMOVED: 'Đã gỡ', SCHEDULED: 'Đã lên lịch' };
export const SKILL_LABEL: Record<SkillCode, string> = { LISTENING: 'Nghe', SPEAKING: 'Nói', READING: 'Đọc', WRITING: 'Viết' };
/** Lý do chính khi từ chối (SCR32 · 397:1202) — mã khớp ContentService::REASONS. */
export const REJECT_REASONS: [string, string][] = [
  ['WRONG_ANSWER', 'Sai đáp án'],
  ['COPYRIGHT', 'Vi phạm bản quyền'],
  ['INAPPROPRIATE', 'Nội dung không phù hợp'],
  ['LOW_QUALITY', 'Chất lượng chưa đạt'],
  ['OTHER', 'Lý do khác'],
];
export const reasonLabel = (code: string | null) => REJECT_REASONS.find(([k]) => k === code)?.[1] ?? '';

const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', ...o });
export const vnDay = (iso: string | null) => (iso ? fmt(iso, { day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
export const vnTime = (iso: string | null) => (iso ? fmt(iso, { hour: '2-digit', minute: '2-digit', hour12: false }) : '');
/** 1.248 (dấu chấm hàng nghìn kiểu Việt Nam). */
export const vnNum = (n: number) => n.toLocaleString('vi-VN');
export const fileSize = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/** Đường dẫn chỉnh sửa: khóa học mở trình soạn khóa học, còn lại mở SCR30. */
export const editHref = (r: Pick<ContentRow, 'id' | 'type' | 'course_id'>) => (r.type === 'COURSE' && r.course_id ? `/dong-gop/khoa-hoc/${r.course_id}/` : `/dong-gop/sua/${r.id}/`);
