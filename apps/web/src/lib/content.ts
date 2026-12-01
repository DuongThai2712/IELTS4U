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

// ───── Bài đăng / diễn đàn ─────
export type PostCategory = 'ANNOUNCEMENT' | 'TIP' | 'NEWS' | 'DISCUSSION';
export type PostStatus = 'DRAFT' | 'SCHEDULED' | 'PUBLISHED' | 'REMOVED';
/** Loại bài đăng (364:6249): Thông báo · Mẹo học · Tin tức; "Thảo luận" là bài của Contributor qua luồng đóng góp. */
export const CATEGORY_LABEL: Record<PostCategory, string> = { ANNOUNCEMENT: 'Thông báo', TIP: 'Mẹo học', NEWS: 'Tin tức', DISCUSSION: 'Thảo luận' };
export const POST_STATUS_LABEL: Record<PostStatus, string> = { DRAFT: 'Nháp', SCHEDULED: 'Đã lên lịch', PUBLISHED: 'Đang hiển thị', REMOVED: 'Đã gỡ' };
export interface PostCard {
  id: string;
  category: PostCategory;
  title: string;
  excerpt: string;
  cover_url: string | null;
  pinned: boolean;
  author: { id: string; name: string; avatar_url: string | null; role: string } | null;
  publish_at: string | null;
  like_count: number;
  comment_count: number;
  view_count: number;
  liked: boolean;
}

// ───── Báo cáo vi phạm ─────
export type ReportTarget = 'CONTENT' | 'POST' | 'COMMENT' | 'USER' | 'MESSAGE';
/** Lý do báo cáo — khớp ReportsController::REASONS. MD11 (2029:1736) cho bài đăng/bình luận/người dùng/tin nhắn; nội dung học tập thêm các lý do của 366:6785. */
export const REPORT_REASONS: [string, string][] = [
  ['SPAM', 'Spam / quảng cáo'],
  ['HARASSMENT', 'Quấy rối / xúc phạm'],
  ['INAPPROPRIATE', 'Nội dung không phù hợp'],
  ['MISINFORMATION', 'Thông tin sai lệch'],
  ['WRONG_ANSWER', 'Sai đáp án'],
  ['COPYRIGHT', 'Vi phạm bản quyền'],
  ['HARD_TO_UNDERSTAND', 'Nội dung khó hiểu'],
  ['OTHER', 'Lý do khác'],
];
export const REASONS_FOR: Record<ReportTarget, string[]> = {
  CONTENT: ['WRONG_ANSWER', 'COPYRIGHT', 'HARD_TO_UNDERSTAND', 'INAPPROPRIATE', 'OTHER'],
  POST: ['SPAM', 'HARASSMENT', 'INAPPROPRIATE', 'MISINFORMATION', 'OTHER'],
  COMMENT: ['SPAM', 'HARASSMENT', 'INAPPROPRIATE', 'MISINFORMATION', 'OTHER'],
  USER: ['SPAM', 'HARASSMENT', 'INAPPROPRIATE', 'MISINFORMATION', 'OTHER'],
  MESSAGE: ['SPAM', 'HARASSMENT', 'INAPPROPRIATE', 'MISINFORMATION', 'OTHER'],
};
export const reportReason = (code: string | null) => REPORT_REASONS.find(([k]) => k === code)?.[1] ?? '';
export const TARGET_LABEL: Record<ReportTarget, string> = { CONTENT: 'Nội dung', POST: 'Bài đăng', COMMENT: 'Bình luận', USER: 'Người dùng', MESSAGE: 'Tin nhắn' };
/** Chữ viết tắt trên avatar tròn (SCR41): 2 chữ cái đầu của họ và tên. */
export const initials = (name: string | null | undefined) => {
  const w = (name ?? '').trim().split(/\s+/).filter(Boolean);
  return ((w.length > 1 ? w[0][0] + w[w.length - 1][0] : (w[0] ?? '?').slice(0, 2)) || '?').toUpperCase();
};

// ───── Khóa học ─────
export type CourseStatus = 'DRAFT' | 'PENDING' | 'PUBLISHED' | 'REJECTED' | 'ARCHIVED';
export type Level = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
export type LessonType = 'VIDEO' | 'READING' | 'EXERCISE' | 'FLASHCARD_SET';
export const COURSE_STATUS_LABEL: Record<CourseStatus, string> = { DRAFT: 'Nháp', PENDING: 'Chờ duyệt', PUBLISHED: 'Đã xuất bản', REJECTED: 'Bị từ chối', ARCHIVED: 'Đã gỡ' };
export const LEVEL_LABEL: Record<Level, string> = { BEGINNER: 'Cơ bản', INTERMEDIATE: 'Trung cấp', ADVANCED: 'Nâng cao' };
export const LESSON_LABEL: Record<LessonType, string> = { VIDEO: 'Video', READING: 'Bài đọc', EXERCISE: 'Bài tập', FLASHCARD_SET: 'Flashcard' };
export interface CourseCard {
  id: string; title: string; short_description: string | null; cover_url: string | null; level: Level | null; skills: SkillCode[];
  status: CourseStatus; revision_of: string | null; lesson_count: number; duration_minutes: number; rating_avg: number | null; rating_count: number; enroll_count: number;
  author: { id: string; name: string; role: string } | null; published_at: string | null; updated_at: string;
}
/** "24 giờ học" / "48 phút". */
export const durationText = (min: number) => (min >= 60 ? `${Math.round(min / 60)} giờ` : `${min} phút`);
/** 12.5k */
export const compact = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace('.0', '')}k` : String(n));
