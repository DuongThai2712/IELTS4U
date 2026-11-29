'use client';
import { Button } from './Button';
import { Modal } from './Modal';
import s from './SandDialog.module.css';

export interface DialogAction {
  label: string;
  kind: 'outline' | 'primary';
  onClick: () => void;
  loading?: boolean;
  loadingLabel?: string;
}

/** Khung chung MD01, MD02, MD03, MD05. */
export function SandDialog({ open, onClose, title, text, actions, busy }: { open: boolean; onClose: () => void; title: string; text: React.ReactNode; actions: DialogAction[]; busy?: boolean }) {
  return (
    <Modal open={open} onClose={onClose} label={title} busy={busy}>
      <div className={s.box}>
        <h2 className={s.title}>{title}</h2>
        <p className={s.text}>{text}</p>
        <div className={s.actions}>
          {actions.map((a) => (
            <Button key={a.label} size="L" width={230} variant={a.kind === 'primary' ? 'Primary' : 'Secondary'} className={a.kind === 'outline' ? s.outline : undefined} onClick={a.onClick} loading={a.loading} loadingLabel={a.loadingLabel} disabled={busy && !a.loading}>
              {a.label}
            </Button>
          ))}
        </div>
      </div>
    </Modal>
  );
}
