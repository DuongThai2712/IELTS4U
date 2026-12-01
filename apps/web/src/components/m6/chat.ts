import type { UserCard } from './Social';

export interface ConvHead { id: string; user: UserCard; read_only: boolean; is_online: boolean | null; other_last_read_id: string | null }
export interface ConvRow extends ConvHead { last_message: string | null; last_message_at: string | null; unread_count: number }
export interface Msg {
  id: string; conversation_id: string; sender_id: string; mine: boolean; client_message_id: string; body: string | null; deleted: boolean; created_at: string;
  attachment: { name: string | null; size: number; mime: string; url: string } | null;
  /** Trạng thái phía máy (chưa lưu trên máy chủ): đang gửi / gửi lỗi. */
  local?: 'sending' | 'failed';
}

const vn = (iso: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', ...o }).format(new Date(iso));
const dayKey = (iso: string) => vn(iso, { year: 'numeric', month: '2-digit', day: '2-digit' });

/** Thời gian ở danh sách hội thoại (SCR-19): "9:30", "Hôm qua", "Thứ hai", "20/10". */
export function listTime(iso: string | null): string {
  if (!iso) return '';
  const now = new Date();
  const diff = (now.getTime() - new Date(iso).getTime()) / 86400000;
  if (dayKey(iso) === dayKey(now.toISOString())) return vn(iso, { hour: 'numeric', minute: '2-digit', hour12: false });
  if (dayKey(iso) === dayKey(new Date(now.getTime() - 86400000).toISOString())) return 'Hôm qua';
  if (diff < 7) return vn(iso, { weekday: 'long' }).replace(/^./, (c) => c.toUpperCase());
  return vn(iso, { day: '2-digit', month: '2-digit' });
}

/** Nhãn ngày trong khung chat: "Hôm nay", "Hôm qua", "02/11/2026". */
export function dayLabel(iso: string): string {
  const now = new Date();
  if (dayKey(iso) === dayKey(now.toISOString())) return 'Hôm nay';
  if (dayKey(iso) === dayKey(new Date(now.getTime() - 86400000).toISOString())) return 'Hôm qua';
  return dayKey(iso);
}
export const sameDay = (a: string, b: string) => dayKey(a) === dayKey(b);
export const clock = (iso: string) => vn(iso, { hour: 'numeric', minute: '2-digit', hour12: false });

/** Bảng emoji đơn giản (vòng 25 ý 8). */
export const EMOJI = ['😀', '😁', '😂', '🤣', '😊', '😍', '😘', '😎', '🤔', '😅', '😢', '😭', '😡', '😴', '🤗', '🙏', '👍', '👎', '👏', '💪', '🙌', '👌', '✌️', '🤝', '❤️', '💯', '🔥', '⭐', '🎉', '✅', '❌', '📚', '✍️', '🎧', '🗣️', '📖', '⏰', '☕', '🍀', '🏆'];

export const newClientId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
