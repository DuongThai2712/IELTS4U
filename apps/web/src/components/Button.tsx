import type { ButtonHTMLAttributes, CSSProperties } from 'react';
import s from './Button.module.css';

type Variant = 'Primary' | 'Secondary' | 'Ghost' | 'Danger';
type Size = 'S' | 'M' | 'L';

const SPINNER: Record<Variant, string> = {
  Primary: '/figma/spinner-white.svg',
  Secondary: '/figma/spinner-brown.svg',
  Ghost: '/figma/spinner-brown.svg',
  Danger: '/figma/spinner-red.svg',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  loadingLabel?: string;
  width?: number | string;
}

/** Button của Figma (component set 46:269). */
export function Button({ variant = 'Primary', size = 'S', loading, loadingLabel = 'Đang tải', width, className, style, children, disabled, ...rest }: ButtonProps) {
  const st: CSSProperties = { ...style, ...(width !== undefined ? { width } : {}) };
  return (
    <button {...rest} style={st} disabled={disabled || loading} aria-busy={loading || undefined} className={[s.btn, s[variant], s[size], className].filter(Boolean).join(' ')}>
      {loading ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={SPINNER[variant]} alt="" className={s.spinner} />
          {loadingLabel}
        </>
      ) : (
        children
      )}
    </button>
  );
}
