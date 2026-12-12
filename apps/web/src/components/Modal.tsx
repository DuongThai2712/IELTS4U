'use client';
import { useEffect, useRef } from 'react';
import s from './Modal.module.css';

/** Hộp thoại dùng chung. Esc để đóng (trừ khi đang xử lý), giữ focus trong hộp. */
export function Modal({ open, onClose, label, children, busy }: { open: boolean; onClose: () => void; label: string; children: React.ReactNode; busy?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);

  // Giữ bản mới nhất của onClose/busy trong ref để effect bên dưới KHÔNG phải phụ thuộc chúng.
  // Trước đây effect phụ thuộc onClose, mà nơi gọi luôn truyền arrow function mới sau mỗi lần
  // render — nên mỗi ký tự gõ vào ô nhập đều làm effect chạy lại, cướp focus về phần tử đầu
  // tiên trong hộp thoại. Hệ quả: chỉ gõ được 1 ký tự rồi mất focus.
  const closeRef = useRef(onClose);
  const busyRef = useRef(busy);
  useEffect(() => {
    closeRef.current = onClose;
    busyRef.current = busy;
  });

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('button, a, input, textarea, select')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busyRef.current) closeRef.current();
      if (e.key === 'Tab' && ref.current) {
        const items = [...ref.current.querySelectorAll<HTMLElement>('button:not(:disabled), a, input, textarea, select')];
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      prev?.focus();
    };
    // Chỉ chạy lại khi mở/đóng hộp thoại.
  }, [open]);

  if (!open) return null;
  return (
    <div className={s.backdrop}>
      <div ref={ref} className={s.panel} role="dialog" aria-modal="true" aria-label={label}>
        {children}
      </div>
    </div>
  );
}
