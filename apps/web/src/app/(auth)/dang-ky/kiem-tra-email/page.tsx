'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { StatusShell } from '@/components/auth/StatusShell';
import { Button } from '@/components/Button';
import { Field } from '@/components/auth/Field';
import { api, ApiError } from '@/lib/api';
import s from './page.module.css';

interface Reg { ticket: string; email: string }
const mask = (e: string) => `**@${e.split('@')[1] ?? ''}`;
const mmss = (n: number) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;

/** SCR04 Kiểm tra email (108:241 mặc định, 108:268 đếm ngược). */
export default function CheckEmailPage() {
  const [reg, setReg] = useState<Reg | null>(null);
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  // Đổi email ngay tại SCR04 (chủ dự án duyệt 2026-11-29, không dựng thêm trên Figma).
  const [editing, setEditing] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [emailErr, setEmailErr] = useState('');
  const [changing, setChanging] = useState(false);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('ielts4u.reg');
      if (raw) setReg(JSON.parse(raw) as Reg);
    } catch {
      /* bỏ qua */
    }
  }, []);
  useEffect(() => {
    if (until <= Date.now()) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [until]);

  const left = Math.max(0, Math.ceil((until - now) / 1000));

  async function resend() {
    if (!reg) return;
    setSending(true);
    try {
      const r = await api<{ retry_after_seconds: number }>('/auth/verify-email/resend', { method: 'POST', body: { registration_ticket: reg.ticket } });
      setUntil(Date.now() + r.retry_after_seconds * 1000);
      setNow(Date.now());
      setSent(true);
    } catch {
      setUntil(Date.now() + 60_000);
    } finally {
      setSending(false);
    }
  }

  async function changeEmail(e: React.FormEvent) {
    e.preventDefault();
    if (!reg) return;
    const v = newEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return setEmailErr('Email không hợp lệ');
    if (v.toLowerCase() === reg.email.toLowerCase()) return setEmailErr('Email mới phải khác email hiện tại');
    setChanging(true);
    setEmailErr('');
    try {
      await api('/auth/register/change-email', { method: 'POST', body: { registration_ticket: reg.ticket, new_email: v } });
      const next = { ...reg, email: v };
      setReg(next);
      try {
        sessionStorage.setItem('ielts4u.reg', JSON.stringify(next));
      } catch {
        /* bỏ qua */
      }
      setEditing(false);
      setNewEmail('');
      setSent(true);
      setUntil(Date.now() + 60_000);
      setNow(Date.now());
    } catch (err) {
      setEmailErr(err instanceof ApiError && err.status === 429 ? 'Bạn đã thao tác quá nhiều lần. Vui lòng thử lại sau.' : err instanceof ApiError && err.status === 422 ? 'Email không hợp lệ' : 'Không thể đổi email. Vui lòng thử lại.');
    } finally {
      setChanging(false);
    }
  }

  return (
    <StatusShell circle="/figma/circle-mint-180.svg" icon="/figma/icon-envelope-open.svg" iconStyle={{ left: 55, top: 51, width: 70, height: 80 }} title="KIỂM TRA HỘP THƯ CỦA BẠN" subSize={20} subSpacing={1} sub={`Chúng tôi đã gửi link xác thực tới ${reg ? mask(reg.email) : '**@…'}`}>
      {editing ? (
        <form className={s.changeForm} onSubmit={changeEmail} noValidate>
          <Field label="Email mới" icon="mail" type="email" autoComplete="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} error={emailErr} autoFocus />
          <div className={s.changeActions}>
            <Button type="submit" size="M" width={543} loading={changing}>
              Đổi email
            </Button>
            <button type="button" className={s.back} onClick={() => { setEditing(false); setEmailErr(''); }}>
              Huỷ
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className={s.resend}>
            {left > 0 ? (
              <Button size="L" width={543} disabled>
                Gửi lại sau {mmss(left)}
              </Button>
            ) : (
              <Button size="M" width={543} onClick={resend} loading={sending} disabled={!reg}>
                Gửi lại email
              </Button>
            )}
          </div>
          <div className={s.links}>
            <button type="button" className={s.change} onClick={() => setEditing(true)} disabled={!reg}>Đổi email</button>
            <Link href="/dang-nhap" className={s.back}>Quay lại</Link>
          </div>
        </>
      )}
      {!editing && sent && left > 0 && (
        <div className={s.ok} role="status">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/figma/icon-tick-circle.svg" alt="" width={24} height={24} />
          Đã gửi email xác thực
        </div>
      )}
    </StatusShell>
  );
}
