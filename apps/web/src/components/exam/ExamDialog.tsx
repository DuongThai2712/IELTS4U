'use client';
import { Modal } from '@/components/Modal';
import s from './ExamDialog.module.css';

/* eslint-disable @next/next/no-img-element */
export interface DialogBtn { label: string; kind: 'primary' | 'outline'; onClick: () => void }

/** Khung MD05 / MD06 dùng chung cho các hộp xác nhận trong phần thi. */
export function ExamDialog({ open, onClose, icon, title, lines, small, buttons, layout = 'row', busy, error }: { open: boolean; onClose: () => void; icon: 'alert' | 'check'; title: string; lines: string[]; small?: string; buttons: DialogBtn[]; layout?: 'row' | 'col'; busy?: boolean; error?: string }) {
  return (
    <Modal open={open} onClose={onClose} label={title} busy={busy}>
      <div className={`${s.box} ${layout === 'col' ? s.narrow : ''}`}>
        <img src={icon === 'alert' ? '/figma/m1/md05-alert.svg' : '/figma/m1/md06-check.svg'} alt="" width={44} height={44} />
        <div className={s.text}>
          <h2>{title}</h2>
          {lines.map((l) => (
            <p key={l}>{l}</p>
          ))}
          {small && <small>{small}</small>}
        </div>
        {error && <p className={s.err} role="alert">{error}</p>}
        <div className={layout === 'col' ? s.col : s.row}>
          {buttons.map((b) => (
            <button key={b.label} type="button" className={`${s.btn} ${b.kind === 'primary' ? s.primary : s.outline}`} onClick={b.onClick} disabled={busy} aria-busy={busy && b.kind === 'primary' ? true : undefined}>
              {b.label}
            </button>
          ))}
        </div>
      </div>
    </Modal>
  );
}
