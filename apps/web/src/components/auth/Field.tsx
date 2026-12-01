'use client';
import { useId, useState, type InputHTMLAttributes } from 'react';
import s from './Field.module.css';

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  icon: 'mail' | 'lock' | 'idcard' | null;
  error?: string;
  labelGap?: number;
}

const ICONS = {
  mail: { src: '/figma/icon-mail.svg', w: 20, h: 14 },
  lock: { src: '/figma/icon-lock.svg', w: 24, h: 24 },
  idcard: { src: '/figma/icon-id-card.svg', w: 24, h: 24 },
};

/** Ô nhập Email / Mật khẩu theo Figma (77:452, 77:490). type="password" có nút ẩn/hiện. */
export function Field({ label, icon, error, labelGap = 24, type, ...rest }: Props) {
  const id = useId();
  const [show, setShow] = useState(false);
  const isPwd = type === 'password';
  const ic = icon ? ICONS[icon] : null;
  return (
    <div>
      <label htmlFor={id} className={s.label} style={{ marginBottom: labelGap }}>
        {label}
      </label>
      <div className={`${s.box} ${error ? s.invalid : ''}`}>
        {ic && (
          <span className={s.icon}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ic.src} alt="" width={ic.w} height={ic.h} />
          </span>
        )}
        <input id={id} className={s.input} type={isPwd && show ? 'text' : type} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} {...rest} />
        {isPwd && (
          <button type="button" className={s.eye} onClick={() => setShow((v) => !v)} aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} aria-pressed={show}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/figma/icon-eye-close.svg" alt="" width={20} height={17} />
          </button>
        )}
      </div>
      {error && (
        <p id={`${id}-err`} className={s.error} role="alert">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/figma/icon-warning.svg" alt="" width={15} height={15} />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
