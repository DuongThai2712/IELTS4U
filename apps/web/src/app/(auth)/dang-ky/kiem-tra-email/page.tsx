'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { StatusShell } from '@/components/auth/StatusShell';
import { Button } from '@/components/Button';
import { api } from '@/lib/api';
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

  return (
    <StatusShell circle="/figma/circle-mint-180.svg" icon="/figma/icon-envelope-open.svg" iconStyle={{ left: 55, top: 51, width: 70, height: 80 }} title="KIỂM TRA HỘP THƯ CỦA BẠN" subSize={20} subSpacing={1} sub={`Chúng tôi đã gửi link xác thực tới ${reg ? mask(reg.email) : '**@…'}`}>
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
        {/* "Đổi email" → SCR03 theo prototype Figma. */}
        <Link href="/dang-ky" className={s.change}>Đổi email</Link>
        <Link href="/dang-nhap" className={s.back}>Quay lại</Link>
      </div>
      {sent && left > 0 && (
        <div className={s.ok} role="status">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/figma/icon-tick-circle.svg" alt="" width={24} height={24} />
          Đã gửi email xác thực
        </div>
      )}
    </StatusShell>
  );
}
