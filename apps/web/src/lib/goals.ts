// Danh sách lựa chọn mục tiêu học tập (SCR06, SCR10) — khớp enum của API (docs/02 mục 3.5).
export const BANDS = ['5.0', '5.5', '6.0', '6.5', '7.0', '7.5', '8.0+'] as const;
export const SKILLS = [
  ['LISTENING', 'Nghe'],
  ['SPEAKING', 'Nói'],
  ['READING', 'Đọc'],
  ['WRITING', 'Viết'],
] as const;
export const LEVELS = [
  ['A2', 'A2'],
  ['B1', 'B1'],
  ['B2', 'B2'],
  ['C1', 'C1'],
  ['UNKNOWN', 'Chưa xác định'],
] as const;

/** dd/mm/yyyy → yyyy-mm-dd; null nếu sai. */
export function parseVnDate(v: string): string | null {
  const m = v.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

