'use client';
import s from './Pager.module.css';

/* eslint-disable @next/next/no-img-element */
/** Hàng phân trang của các bảng Module 2 (Figma 384:718): ‹ 1 2 3 › · "7 dòng/trang". */
export function Pager({ page, totalPages, onPage, size, sizes, onSize }: { page: number; totalPages: number; onPage: (p: number) => void; size?: number; sizes?: number[]; onSize?: (n: number) => void }) {
  const pages = Array.from({ length: Math.max(1, totalPages) }, (_, i) => i + 1).filter((n) => n === 1 || n === totalPages || Math.abs(n - page) <= 2);
  return (
    <nav className={s.row} aria-label="Phân trang">
      <button type="button" className={s.arrow} onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Trang trước">
        <img src="/figma/m2/c-left.svg" alt="" width={14} height={14} />
      </button>
      {pages.map((n, i) => (
        <span key={n} className={s.group}>
          {i > 0 && n - pages[i - 1] > 1 && <span className={s.dots}>…</span>}
          <button type="button" className={n === page ? s.on : s.num} aria-current={n === page ? 'page' : undefined} onClick={() => onPage(n)}>{n}</button>
        </span>
      ))}
      <button type="button" className={s.arrow} onClick={() => onPage(page + 1)} disabled={page >= totalPages} aria-label="Trang sau">
        <img src="/figma/m2/c-right.svg" alt="" width={14} height={14} />
      </button>
      {size && sizes && onSize && (
        <label className={s.size}>
          <select value={size} onChange={(e) => onSize(Number(e.target.value))} aria-label="Số dòng mỗi trang">
            {sizes.map((n) => <option key={n} value={n}>{n} dòng/trang</option>)}
          </select>
          <img src="/figma/m2/c-chev-sm.svg" alt="" width={12} height={12} />
        </label>
      )}
    </nav>
  );
}
