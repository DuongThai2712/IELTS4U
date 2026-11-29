'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { Banner } from '@/components/auth/Banner';
import { Field } from '@/components/auth/Field';
import { StatusShell } from '@/components/auth/StatusShell';
import { TopBar } from '@/components/auth/TopBar';
import { Button } from '@/components/Button';
import { api, ApiError } from '@/lib/api';
import s from './page.module.css';

/** Điểm độ mạnh 0–5 cho 5 vạch "Độ mạnh" của SCR08. */
function strength(p: string): number {
  if (!p) return 0;
  let n = 0;
  if (p.length >= 8) n++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) n++;
  if (/\d/.test(p)) n++;
  if (/[^A-Za-z0-9]/.test(p)) n++;
  if (p.length >= 12) n++;
  return n;
}
const valid = (p: string) => p.length >= 8 && /[A-Z]/.test(p) && /[a-z]/.test(p) && /\d/.test(p);

function Reset() {
  const router = useRouter();
  const params = useSearchParams();
  const token = useRef<string | null>(null);
  const [state, setState] = useState<'checking' | 'form' | 'expired'>('checking');
  const [pwd, setPwd] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errs, setErrs] = useState<{ pwd?: string; confirm?: string; _?: string }>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (token.current !== null) return;
    token.current = params.get('token') ?? '';
    window.history.replaceState(null, '', '/dat-lai-mat-khau');
    if (!token.current) return setState('expired');
    api(`/auth/password/reset/validate?token=${encodeURIComponent(token.current)}`).then(() => setState('form'), () => setState('expired'));
  }, [params]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const next: typeof errs = {};
    if (!valid(pwd)) next.pwd = 'Mật khẩu tối thiểu 8 ký tự, gồm chữ hoa, chữ thường và số';
    if (confirm !== pwd) next.confirm = 'Mật khẩu xác nhận không khớp';
    setErrs(next);
    if (Object.keys(next).length) return;
    setLoading(true);
    try {
      await api('/auth/password/reset', { method: 'POST', body: { token: token.current, new_password: pwd, confirm_password: confirm } });
      router.replace('/dang-nhap');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'TOKEN_INVALID_OR_EXPIRED') setState('expired');
      else if (err instanceof ApiError && err.code === 'VALIDATION_FAILED') setErrs({ pwd: err.fields.new_password, confirm: err.fields.confirm_password });
      else setErrs({ _: err instanceof ApiError ? err.message : 'Không thể kết nối. Vui lòng thử lại.' });
    } finally {
      setLoading(false);
    }
  }

  if (state === 'checking') return null;
  if (state === 'expired')
    return (
      <StatusShell circle="/figma/circle-red2-180.svg" icon="/figma/icon-clock-up.svg" iconStyle={{ left: 45, top: 44, width: 91.66, height: 91.66 }} title="LIÊN KẾT ĐÃ HẾT HẠN HOẶC ĐÃ ĐƯỢC SỬ DỤNG">
        <div className={s.retry}>
          <Button size="L" width={446} onClick={() => router.push('/quen-mat-khau')}>
            Yêu cầu liên kết mới
          </Button>
        </div>
      </StatusShell>
    );

  const score = strength(pwd);
  return (
    <div className={s.page}>
      <div className={s.inner}>
        <TopBar />
        <h1 className={s.title}>ĐẶT MẬT KHẨU MỚI</h1>
        <form className={s.body} onSubmit={submit} noValidate>
          <Field label="Mật khẩu mới" icon="lock" type="password" autoComplete="new-password" placeholder="Tối thiểu 8 kí tự" value={pwd} onChange={(e) => setPwd(e.target.value)} error={errs.pwd} labelGap={28} />
          <div className={s.strength} aria-label={`Độ mạnh ${score}/5`}>
            <span>Độ mạnh</span>
            <span className={s.bars}>
              {[0, 1, 2, 3, 4].map((i) => (
                <span key={i} className={`${s.bar} ${i < score ? s.barOn : ''}`} />
              ))}
            </span>
          </div>
          <div className={s.confirm}>
            <Field label="Xác nhận lại mật khẩu" icon="lock" type="password" autoComplete="new-password" placeholder="Tối thiểu 8 kí tự" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={errs.confirm} labelGap={28} />
          </div>
          {errs._ && (
            <div className={s.error}>
              <Banner kind="error">{errs._}</Banner>
            </div>
          )}
          <div className={s.submit}>
            <Button type="submit" size="M" width={355} disabled={!pwd || !confirm} loading={loading}>
              Đặt lại mật khẩu
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function ResetPage() {
  return (
    <Suspense>
      <Reset />
    </Suspense>
  );
}
