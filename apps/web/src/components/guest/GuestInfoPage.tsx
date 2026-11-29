'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import authStyles from '@/components/auth/AuthShell.module.css';
import { Button } from '@/components/Button';
import { GuestFooter } from './GuestFooter';
import s from './GuestInfoPage.module.css';

export function GuestInfoPage({ title, intro, sections, current }: { title: string; intro: string; sections: [string, React.ReactNode][]; current: 'about' | 'support' }) {
  const router = useRouter();
  return (
    <div className={s.page}>
      <div className={s.canvas}>
        <Link href="/" className={`${authStyles.logo} ${s.logo}`} aria-label="IELTS4U – về trang chủ">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/figma/logo-pen.svg" alt="" />
          <span className={authStyles.logoText}>IELTS4U</span>
        </Link>
        <div className={s.signup}>
          <Button variant="Secondary" onClick={() => router.push('/dang-ky')}>Đăng kí</Button>
        </div>
        <div className={s.signin}>
          <Button onClick={() => router.push('/dang-nhap')}>Đăng nhập</Button>
        </div>
        <article className={s.content}>
          <Link href="/" className={s.back}>← Về trang chủ</Link>
          <h1 className={s.title}>{title}</h1>
          <p className={s.intro}>{intro}</p>
          {sections.map(([h, body]) => (
            <section key={h} className={s.section}>
              <h2>{h}</h2>
              {body}
            </section>
          ))}
        </article>
        <GuestFooter current={current} className={s.footer} />
      </div>
    </div>
  );
}
