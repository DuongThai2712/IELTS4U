'use client';
import { useEffect, useRef, useState } from 'react';
import s from './Dropdown.module.css';

/**
 * Ô chọn của SCR24 (nút trắng viền #e1b16e) và danh sách xổ DD06/DD07 (nền trắng, viền #d9d9d9, bo 12).
 * Bàn phím: Enter/Space mở, ↑/↓ chọn, Esc đóng.
 */
export function Dropdown<T extends string>({ value, options, onChange, width, label }: { value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; width: number; label: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);
  const cur = options.find(([v]) => v === value)?.[1] ?? '';
  const key = (e: React.KeyboardEvent) => {
    const i = options.findIndex(([v]) => v === value);
    if (e.key === 'Escape') setOpen(false);
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const n = options[(i + (e.key === 'ArrowDown' ? 1 : options.length - 1)) % options.length];
      onChange(n[0]);
    }
  };
  return (
    <div className={s.box} ref={box} onKeyDown={key}>
      <button type="button" className={s.btn} style={{ width }} onClick={() => setOpen((o) => !o)} aria-haspopup="listbox" aria-expanded={open} aria-label={`${label}: ${cur}`}>
        <span>{cur}</span>
        <i aria-hidden>&gt;</i>
      </button>
      {open && (
        <ul className={s.menu} role="listbox" aria-label={label} style={{ minWidth: width }}>
          {options.map(([v, t]) => (
            <li key={v} role="option" aria-selected={v === value} className={v === value ? s.on : undefined} onClick={() => (onChange(v), setOpen(false))}>
              {t}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
