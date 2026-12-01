'use client';
import { useEffect, useRef, useState } from 'react';
import s from './page.module.css';

export interface Range { from: string | null; to: string | null } // YYYY-MM-DD (giờ Việt Nam)

const pad = (n: number) => String(n).padStart(2, '0');
const key = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
export const vnDate = (k: string) => `${k.slice(8, 10)}/${k.slice(5, 7)}/${k.slice(0, 4)}`;
/** Hôm nay theo giờ Việt Nam. */
const todayKey = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

/**
 * DD08 · Chọn khoảng thời gian (lịch) — node 2038:702. Bấm ngày thứ nhất = "Từ", ngày thứ hai = "Đến"
 * (chọn ngày trước "Từ" thì tự đổi chỗ); bấm lần ba bắt đầu khoảng mới.
 * "Áp dụng" khi chưa chọn ngày nào = xem tất cả thời gian.
 */
export function DateRangePicker({ value, onApply, onClose }: { value: Range; onApply: (r: Range) => void; onClose: () => void }) {
  const today = todayKey();
  const start = value.from ?? today;
  const [ym, setYm] = useState({ y: Number(start.slice(0, 4)), m: Number(start.slice(5, 7)) - 1 });
  const [sel, setSel] = useState<Range>(value);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node) && !(e.target as HTMLElement).closest('[data-dd08-anchor]')) onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const first = new Date(Date.UTC(ym.y, ym.m, 1));
  const lead = (first.getUTCDay() + 6) % 7; // T2 là cột đầu
  const days = new Date(Date.UTC(ym.y, ym.m + 1, 0)).getUTCDate();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));

  const pick = (k: string) => {
    if (!sel.from || sel.to) setSel({ from: k, to: null });
    else if (k === sel.from) setSel({ from: null, to: null });
    else setSel(k < sel.from ? { from: k, to: sel.from } : { from: sel.from, to: k });
  };
  const move = (d: number) => setYm(({ y, m }) => ({ y: m + d < 0 ? y - 1 : m + d > 11 ? y + 1 : y, m: (m + d + 12) % 12 }));

  return (
    <div ref={ref} className={s.dd08} role="dialog" aria-label="Chọn khoảng thời gian">
      <p className={s.ddTitle}>Chọn khoảng thời gian</p>
      <div className={s.ddMonth}>
        <button type="button" onClick={() => move(-1)} aria-label="Tháng trước">‹</button>
        <span>Tháng {ym.m + 1}/{ym.y}</span>
        <button type="button" onClick={() => move(1)} aria-label="Tháng sau">›</button>
      </div>
      <div className={s.ddGrid}>
        <div className={s.ddWeek}>{['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d) => <span key={d} className={s.ddHead}>{d}</span>)}</div>
        {weeks.map((w, i) => (
          <div key={i} className={s.ddWeek}>
            {w.map((d, j) => {
              if (!d) return <span key={j} className={s.ddDay} />;
              const k = key(ym.y, ym.m, d);
              const end = k === sel.from || k === sel.to;
              const mid = sel.from && sel.to && k > sel.from && k < sel.to;
              return (
                <button key={j} type="button" className={[s.ddDay, end ? s.ddEnd : mid ? s.ddMid : '', k === today && !end ? s.ddToday : ''].join(' ')} onClick={() => pick(k)} aria-pressed={end}>
                  {d}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <p className={s.ddRange}>{sel.from ? `Từ ${vnDate(sel.from)}  →  Đến ${vnDate(sel.to ?? sel.from)}` : 'Tất cả thời gian'}</p>
      <div className={s.ddActions}>
        <button type="button" className={s.ddCancel} onClick={onClose}>Hủy</button>
        <button type="button" className={s.ddApply} onClick={() => onApply(sel.from ? { from: sel.from, to: sel.to ?? sel.from } : { from: null, to: null })}>Áp dụng</button>
      </div>
    </div>
  );
}
