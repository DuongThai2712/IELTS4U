import { apiDownload } from '@/lib/api';

/** Kiểu dữ liệu và tiện ích chung của Module 5. */
export type Skill = 'LISTENING' | 'READING' | 'WRITING' | 'SPEAKING';
export type Range = '7d' | '30d' | '90d';
export interface Kpi { value: number; delta_percent: number | null }
export interface SeriesPoint { label: string; from: string; to: string; [k: string]: number | string }
export interface TopLearner { rank: number; user: { id: string; name: string }; attempts: number; avg_band: number; completion_percent: number; last_active_at: string | null }
export interface AiStatus { total: number; done: { count: number; percent: number }; processing: { count: number; percent: number }; failed: { count: number; percent: number } }

export const SKILL_VI: Record<Skill, string> = { LISTENING: 'Nghe', READING: 'Đọc', WRITING: 'Viết', SPEAKING: 'Nói' };
export const SKILL_EN: Record<Skill, string> = { LISTENING: 'Listening', READING: 'Reading', WRITING: 'Writing', SPEAKING: 'Speaking' };
export const num = (n: number) => n.toLocaleString('vi-VN');

/** "5 phút trước", "Hôm qua", "2 ngày trước", "1 tuần trước"… */
export function ago(iso: string | null): string {
  if (!iso) return '—';
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'Vừa xong';
  if (s < 3600) return `${Math.floor(s / 60)} phút trước`;
  if (s < 86400) return `${Math.floor(s / 3600)} giờ trước`;
  const d = Math.floor(s / 86400);
  if (d === 1) return 'Hôm qua';
  if (d < 7) return `${d} ngày trước`;
  if (d < 30) return `${Math.floor(d / 7)} tuần trước`;
  if (d < 365) return `${Math.floor(d / 30)} tháng trước`;
  return `${Math.floor(d / 365)} năm trước`;
}

/** Tải tệp Excel từ API (Bearer) rồi lưu về máy. */
export async function downloadXlsx(path: string): Promise<void> {
  const { blob, filename } = await apiDownload(path);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Giờ Việt Nam: "02/11 09:05" và "02/11/2026 09:12". */
const parts = (iso: string, year: boolean) => {
  const o = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: year ? 'numeric' : undefined, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${o.day}/${o.month}${year ? `/${o.year}` : ''} ${o.hour}:${o.minute}`;
};
export const dayTime = (iso: string) => parts(iso, false);
export const fullDayTime = (iso: string) => parts(iso, true);
