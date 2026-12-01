'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AuthShell } from '@/components/auth/AuthShell';
import { Field } from '@/components/auth/Field';
import { Turnstile } from '@/components/auth/Turnstile';
import { Button } from '@/components/Button';
import { api, ApiError } from '@/lib/api';
import { TERMS_URL } from '@/lib/links';
import s from './page.module.css';

type Errors = Partial<Record<'full_name' | 'email' | 'password' | 'confirm_password' | 'accept_terms' | '_', string>>;

const PWD_RULE = 'Mật khẩu tối thiểu 8 ký tự, gồm chữ hoa, chữ thường và số';

/** Kiểm tra phía client đúng các câu lỗi trên Figma SCR03 (102:205). Server kiểm tra lại. */
function validate(v: { full_name: string; email: string; password: string; confirm: string; terms: boolean }): Errors {
  const e: Errors = {};
  if (!v.full_name.trim()) e.full_name = 'Vui lòng nhập họ tên';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) e.email = 'Email không đúng định dạng';
  if (v.password.length < 8 || !/[A-Z]/.test(v.password) || !/[a-z]/.test(v.password) || !/\d/.test(v.password)) e.password = PWD_RULE;
  if (v.confirm !== v.password) e.confirm_password = 'Mật khẩu xác nhận không khớp';
  if (!v.terms) e.accept_terms = 'terms';
  return e;
}

export default function RegisterPage() {
  const router = useRouter();
  const [v, setV] = useState({ full_name: '', email: '', password: '', confirm: '', terms: false });
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);
  const [captchaNeeded, setCaptchaNeeded] = useState(false);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const filled = v.full_name !== '' && v.email !== '' && v.password !== '' && v.confirm !== '';

  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV((o) => ({ ...o, [k]: k === 'terms' ? e.target.checked : e.target.value }));

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    const e = validate(v);
    setErrors(e);
    if (Object.keys(e).length || loading) return;
    setLoading(true);
    try {
      const r = await api<{ registration_ticket: string; masked_email: string }>('/auth/register', {
        method: 'POST',
        body: { full_name: v.full_name.trim(), email: v.email.trim(), password: v.password, confirm_password: v.confirm, accept_terms: true, captcha_token: captcha },
      });
      // Vé đăng ký chỉ giữ trong phiên tab (dùng cho "Đổi email" và "Gửi lại" ở SCR04).
      sessionStorage.setItem('ielts4u.reg', JSON.stringify({ ticket: r.registration_ticket, email: v.email.trim() }));
      router.push('/dang-ky/kiem-tra-email');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'VALIDATION_FAILED') {
        const f = err.fields;
        setErrors({ ...f, password: f.password ? PWD_RULE : f.password, accept_terms: f.accept_terms ? 'terms' : undefined });
      } else if (err instanceof ApiError && err.code === 'CAPTCHA_REQUIRED') {
        setCaptchaNeeded(true);
      } else {
        setErrors({ _: err instanceof ApiError ? err.message : 'Không thể kết nối. Vui lòng thử lại.' });
      }
      setCaptcha(null);
    } finally {
      setLoading(false);
    }
  }

  const gap = (k: keyof Errors) => (errors[k] ? s.nextAfterError : s.next);

  return (
    <AuthShell title="TẠO TÀI KHOẢN" compact>
      <form className={s.form} onSubmit={submit} noValidate>
        <Field label="Họ tên" icon="idcard" placeholder="Nhập họ và tên" autoComplete="name" maxLength={100} value={v.full_name} onChange={set('full_name')} error={errors.full_name} labelGap={15} />
        <div className={gap('full_name')}>
          <Field label="Email" icon="mail" type="email" placeholder="name@example.com" autoComplete="email" value={v.email} onChange={set('email')} error={errors.email} labelGap={15} />
        </div>
        <div className={gap('email')}>
          <Field label="Mật khẩu" icon="lock" type="password" placeholder="Tối thiểu 8 kí tự" autoComplete="new-password" value={v.password} onChange={set('password')} error={errors.password} labelGap={15} />
        </div>
        <div className={gap('password')}>
          <Field label="Xác nhận lại mật khẩu" icon="lock" type="password" placeholder="Nhập lại mật khẩu" autoComplete="new-password" value={v.confirm} onChange={set('confirm')} error={errors.confirm_password} labelGap={15} />
        </div>
        <div className={gap('confirm_password')}>
          <label className={s.terms}>
            <input type="checkbox" className={s.check} checked={v.terms} onChange={set('terms')} />
            <span>
              Tôi đồng ý với{' '}
              <a className={s.termsLink} href={TERMS_URL} target="_blank" rel="noopener noreferrer">
                Điều khoản dịch vụ
              </a>
            </span>
          </label>
          {errors.accept_terms && (
            <p className={s.termsError} role="alert">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/figma/icon-warning.svg" alt="" width={15} height={15} />
              <span>
                Bạn cần đồng ý{' '}
                <a className={s.termsLink} href={TERMS_URL} target="_blank" rel="noopener noreferrer">
                  Điều khoản dịch vụ
                </a>
              </span>
            </p>
          )}
          {errors._ && (
            <p className={s.termsError} role="alert">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/figma/icon-warning.svg" alt="" width={15} height={15} />
              <span>{errors._}</span>
            </p>
          )}
        </div>
        {captchaNeeded && (
          <div className={s.captcha}>
            <Turnstile onToken={setCaptcha} />
          </div>
        )}
        <div className={s.submit}>
          <Button type="submit" size="M" width={360} style={!filled ? { height: 44 } : undefined} disabled={!filled || (captchaNeeded && !captcha)} loading={loading}>
            Đăng kí
          </Button>
        </div>
        <p className={s.signin}>
          <span>Đã có tài khoản?</span>
          <Link href="/dang-nhap">Đăng nhập</Link>
        </p>
      </form>
    </AuthShell>
  );
}
