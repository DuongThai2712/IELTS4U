import Link from 'next/link';
import s from './AuthShell.module.css';

/** Khung chung các màn xác thực (logo trái, "← Về trang chủ" phải, icon mũ tốt nghiệp, tiêu đề). */
export function AuthShell({ title, subtitle, icon = '/figma/auth-cap.svg', children }: { title: string; subtitle?: string; icon?: string; children: React.ReactNode }) {
  return (
    <div className={s.page}>
      <div className={s.inner}>
        <Link href="/" className={s.logo} aria-label="IELTS4U – về trang chủ">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/figma/logo-pen.svg" alt="" />
          <span className={s.logoText}>IELTS4U</span>
        </Link>
        <Link href="/" className={s.home}>← Về trang chủ</Link>
        <div className={s.hero}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={icon} alt="" className={s.icon} />
          <h1 className={`t-heading1 ${s.title}`}>{title}</h1>
          {subtitle && <p className={`t-body1 ${s.subtitle}`}>{subtitle}</p>}
        </div>
        <div className={s.body}>{children}</div>
      </div>
    </div>
  );
}
