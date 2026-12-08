import Link from 'next/link';
import s from './AuthShell.module.css';

/** Logo IELTS4U (trái) và "← Về trang chủ" (phải) dùng chung cho 20 màn xác thực (G10). */
export function TopBar() {
  return (
    <>
      <Link href="/" className={s.logo} aria-label="IELTS4U – về trang chủ">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/figma/logo-pen.svg" alt="" />
        <span className={s.logoText}>IELTS4U</span>
      </Link>
      <Link href="/" className={s.home}>← Về trang chủ</Link>
    </>
  );
}
