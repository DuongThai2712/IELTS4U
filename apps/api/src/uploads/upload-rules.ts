import type { UploadPurpose } from '@prisma/client';

export const MB = 1024 * 1024;

/** MIME nhận theo magic bytes → MIME lưu. */
const IMG = { 'image/jpeg': 'image/jpeg', 'image/png': 'image/png' } as const;
const AUDIO = { 'audio/webm': 'audio/webm', 'video/webm': 'audio/webm', 'audio/ogg': 'audio/ogg', 'audio/opus': 'audio/ogg', 'audio/mpeg': 'audio/mpeg', 'audio/x-m4a': 'audio/mp4', 'audio/mp4': 'audio/mp4', 'video/mp4': 'audio/mp4' } as const;
const DOCS = {
  'application/pdf': 'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
} as const;

export interface Rule { maxBytes: number; accept: Record<string, string>; label: string }

/** docs/02 mục 1.6 + quyết định vòng 21 (tệp đính kèm chat: ảnh, PDF, DOCX < 5 MB). */
export const RULES: Record<UploadPurpose, Rule> = {
  AVATAR: { maxBytes: 2 * MB, accept: IMG, label: 'JPG, PNG tối đa 2 MB' },
  HANDWRITING: { maxBytes: 10 * MB, accept: IMG, label: 'JPG, PNG tối đa 10 MB' },
  SPEAKING_ANSWER: { maxBytes: 15 * MB, accept: AUDIO, label: 'WebM, OGG, MP3, M4A tối đa 15 MB' },
  CHAT_ATTACHMENT: { maxBytes: 5 * MB, accept: { ...IMG, ...DOCS }, label: 'Ảnh JPG/PNG, PDF, DOCX dưới 5 MB' },
  EXAM_MEDIA: { maxBytes: 200 * MB, accept: { ...IMG, ...AUDIO, 'application/pdf': 'application/pdf' }, label: 'Ảnh, audio, PDF' },
};

export const PURPOSE_FROM_API: Record<string, UploadPurpose> = {
  avatar: 'AVATAR',
  handwriting: 'HANDWRITING',
  speaking_answer: 'SPEAKING_ANSWER',
  chat_attachment: 'CHAT_ATTACHMENT',
};

export const EXT: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
};
