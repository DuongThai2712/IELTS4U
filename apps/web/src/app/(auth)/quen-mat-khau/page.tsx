'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Banner } from '@/components/auth/Banner';
import { Field } from '@/components/auth/Field';
import { StatusShell } from '@/components/auth/StatusShell';
import { TopBar } from '@/components/auth/TopBar';
import { Button } from '@/components/Button';
import { api, ApiError } from '@/lib/api';
import s from './page.module.css';

const mmss = (n: number) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;

function BackToLogin({ className }: { className?: string }) {
  return (
    <p className={`${s.back} ${className ?? ''}`}>
      <Link href="/dang-nhap">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/figma/icon-arrow-left.svg" alt="" width={24} height={24} />
        Quay lại đăng nhập
      </Link>
    </p>
  );
}

/** SCR07 Quên mật khẩu. Luôn báo "đã gửi" để không lộ email có tồn tại hay không. */
export default function ForgotPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [sentUntil, setSentUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!sentUntil) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [sentUntil]);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    if (!email.trim() || loading) return;
    setLoading(true);
    setError(null);
    setFieldError(undefined);
    try {
      await api('/auth/password/forgot', { method: 'POST', body: { email: email.trim() } });
      setSentUntil(Date.now() + 60_000);
      setNow(Date.now());
    } catch (err) {
      if (err instanceof ApiError && err.code === 'VALIDATION_FAILED') setFieldError('Email không đúng định dạng');
      else if (err instanceof ApiError && err.code === 'RATE_LIMITED') {
        setSentUntil(0);
        setError(err.message);
      } else setError(err instanceof ApiError ? err.message : 'Không thể kết nối. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  }

  if (sentUntil) {
    const left = Math.max(0, Math.ceil((sentUntil - now) / 1000));
    return (
      <StatusShell circle="/figma/circle-mint-180.svg" icon="/figma/icon-envelope-open.svg" iconStyle={{ left: 55, top: 51, width: 70, height: 80 }} title="KIỂM TRA EMAIL CỦA BẠN">
        <p className={s.sentSub}>Nếu email tồn tại trong hệ thống, chúng tôi đã gửi hướng dẫn đặt lại mật khẩu. Vui lòng kiểm tra hộp thư (kể cả mục spam).</p>
        <div className={s.resend}>
          <Button size="L" width={543} disabled={left > 0} loading={loading} onClick={() => send()}>
            {left > 0 ? `Gửi lại sau ${mmss(left)}` : 'Gửi lại email'}
          </Button>
        </div>
        <BackToLogin className={s.sentBack} />
      </StatusShell>
    );
  }

  return (
    <div className={s.page}>
      <div className={s.inner}>
        <TopBar />
        <div className={s.head}>
          <h1 className={s.title}>QUÊN MẬT KHẨU?</h1>
          <p className={s.sub}>Nhập email để nhận liên kết đặt lại mật khẩu</p>
        </div>
        <form className={s.body} onSubmit={send} noValidate>
          {error && (
            <div className={s.banner}>
              <Banner kind="error">{error}</Banner>
            </div>
          )}
          <div className={`${s.field} ${error ? s.fieldBanner : ''}`}>
            <Field label="Email" icon="mail" type="email" autoComplete="email" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} error={fieldError} labelGap={13} />
          </div>
          <div className={s.submit}>
            <Button type="submit" size="M" width={333} disabled={!email.trim()} loading={loading}>
              Gửi liên kết đặt lại
            </Button>
          </div>
          <BackToLogin />
        </form>
      </div>
    </div>
  );
}
