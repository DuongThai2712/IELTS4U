'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { AuthShell } from '@/components/auth/AuthShell';
import { Banner, bannerActionClass } from '@/components/auth/Banner';
import { Field } from '@/components/auth/Field';
import { Turnstile } from '@/components/auth/Turnstile';
import { Button } from '@/components/Button';
import { api, ApiError, deviceInfo } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import s from './page.module.css';

type Notice =
  | { kind: 'invalid' }
  | { kind: 'locked'; until: number }
  | { kind: 'unverified' }
  | { kind: 'replaced' }
  | { kind: 'generic'; message: string };

const mmss = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { signedIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(params.get('ly-do') === 'thiet-bi-khac' ? { kind: 'replaced' } : null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [captchaNeeded, setCaptchaNeeded] = useState(false);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [resendState, setResendState] = useState<'idle' | 'sending' | 'sent'>('idle');

  useEffect(() => {
    if (notice?.kind !== 'locked') return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [notice]);

  const lockedLeft = notice?.kind === 'locked' ? Math.max(0, Math.ceil((notice.until - now) / 1000)) : 0;
  const filled = email.trim() !== '' && password !== '';

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!filled || loading) return;
    setLoading(true);
    setFields({});
    try {
      const r = await api<{ access_token: string; user: { onboarding_goal_set: boolean } }>('/auth/login', {
        method: 'POST',
        body: { email: email.trim(), password, captcha_token: captcha, device: deviceInfo() },
      });
      await signedIn(r.access_token);
      const next = params.get('next');
      router.replace(!r.user.onboarding_goal_set ? '/thiet-lap-muc-tieu' : next && next.startsWith('/') && !next.startsWith('//') ? next : '/trang-chu');
    } catch (err) {
      if (!(err instanceof ApiError)) setNotice({ kind: 'generic', message: 'Không thể kết nối. Vui lòng thử lại.' });
      else if (err.code === 'INVALID_CREDENTIALS') setNotice({ kind: 'invalid' });
      else if (err.code === 'ACCOUNT_LOCKED') setNotice({ kind: 'locked', until: Date.now() + (err.body.details?.retry_after_seconds ?? 900) * 1000 });
      else if (err.code === 'EMAIL_NOT_VERIFIED') setNotice({ kind: 'unverified' });
      else if (err.code === 'CAPTCHA_REQUIRED') setCaptchaNeeded(true);
      else if (err.code === 'VALIDATION_FAILED') setFields(err.fields);
      else setNotice({ kind: 'generic', message: err.message });
      setCaptcha(null);
    } finally {
      setLoading(false);
    }
  }

  async function resend() {
    setResendState('sending');
    try {
      await api('/auth/verify-email/resend', { method: 'POST', body: { email: email.trim() } });
    } catch {
      /* luôn báo đã gửi để không lộ thông tin */
    }
    setResendState('sent');
  }

  const hasBanner = notice !== null && !(notice.kind === 'locked' && lockedLeft === 0);

  return (
    <AuthShell title="CHÀO MỪNG BẠN TRỞ LẠI!" subtitle="Đăng nhập để tiếp tục hành trình chinh phục IELTS">
      <form className={s.form} onSubmit={submit} noValidate>
        {hasBanner && (
          <div className={s.topBanner}>
            {notice.kind === 'invalid' && <Banner kind="warning">Email hoặc mật khẩu không chính xác</Banner>}
            {notice.kind === 'locked' && <Banner kind="error">Bạn đã nhập sai quá 5 lần. Vui lòng thử lại sau!</Banner>}
            {notice.kind === 'replaced' && <Banner kind="warning">Tài khoản đã đăng nhập ở thiết bị khác. Vui lòng đăng nhập lại.</Banner>}
            {notice.kind === 'generic' && <Banner kind="warning">{notice.message}</Banner>}
            {notice.kind === 'unverified' && (
              <Banner
                kind="warning"
                action={
                  <button type="button" className={bannerActionClass} onClick={resend} disabled={resendState !== 'idle'}>
                    {resendState === 'sent' ? 'Đã gửi lại email' : 'Gửi lại email xác thực'}
                  </button>
                }
              >
                Email chưa được xác thực
              </Banner>
            )}
          </div>
        )}
        <div className={hasBanner ? s.afterBanner : s.top}>
          <Field label="Email" icon="mail" type="email" autoComplete="email" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} error={fields.email} labelGap={hasBanner ? 14 : 23} required />
        </div>
        <div className={hasBanner ? s.pwdBanner : s.pwd}>
          <Field label="Mật khẩu" icon="lock" type="password" autoComplete="current-password" placeholder="Tối thiểu 8 kí tự" value={password} onChange={(e) => setPassword(e.target.value)} error={fields.password} labelGap={hasBanner ? 14 : 16} required />
        </div>
        <p className={`${s.forgot} ${hasBanner ? s.forgotBanner : ''}`}>
          <Link href="/quen-mat-khau">Quên mật khẩu</Link>
        </p>
        {captchaNeeded && (
          <div className={s.captcha}>
            <Turnstile onToken={setCaptcha} />
          </div>
        )}
        <div className={`${s.submit} ${hasBanner ? s.submitBanner : ''}`}>
          <Button type="submit" size={filled || loading ? 'M' : 'S'} width={360} disabled={!filled || lockedLeft > 0 || (captchaNeeded && !captcha)} loading={loading} loadingLabel="Đang đăng nhập....">
            Đăng nhập
          </Button>
        </div>
        <p className={`${s.signup} ${hasBanner ? s.signupBanner : ''}`}>
          <span>Chưa có tài khoản?</span>
          <Link href="/dang-ky">Đăng kí</Link>
        </p>
        {lockedLeft > 0 && <p className={s.retry}>Thử lại sau: {mmss(lockedLeft)}</p>}
      </form>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
