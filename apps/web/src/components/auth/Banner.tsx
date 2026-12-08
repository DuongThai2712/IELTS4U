import s from './Banner.module.css';

export function Banner({ kind, children, action }: { kind: 'warning' | 'error'; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className={`${s.banner} ${kind === 'error' ? s.error : ''}`} role="alert">
      <div className={s.msg}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={kind === 'error' ? '/figma/icon-error-circle.svg' : '/figma/icon-warning.svg'} alt="" width={kind === 'error' ? 24 : 25} height={kind === 'error' ? 24 : 25} />
        <span>{children}</span>
      </div>
      {action}
    </div>
  );
}
export const bannerActionClass = s.action;
