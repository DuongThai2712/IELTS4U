import { TopBar } from './TopBar';
import s from './AuthShell.module.css';

/** Khung chung các màn xác thực (logo trái, "← Về trang chủ" phải, icon mũ tốt nghiệp, tiêu đề). */
export function AuthShell({ title, subtitle, icon = '/figma/auth-cap.svg', compact, children }: { title: string; subtitle?: string; icon?: string; compact?: boolean; children: React.ReactNode }) {
  return (
    <div className={`${s.page} ${compact ? s.compact : ''}`}>
      <div className={s.inner}>
        <TopBar />
        {compact ? (
          <div className={s.heroCompact}>
            <h1 className={s.titleCompact}>{title}</h1>
          </div>
        ) : (
          <div className={s.hero}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={icon} alt="" className={s.icon} />
            <h1 className={`t-heading1 ${s.title}`}>{title}</h1>
            {subtitle && <p className={`t-body1 ${s.subtitle}`}>{subtitle}</p>}
          </div>
        )}
        <div className={s.body}>{children}</div>
      </div>
    </div>
  );
}
