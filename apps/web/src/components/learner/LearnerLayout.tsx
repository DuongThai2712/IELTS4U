'use client';
import { useState } from 'react';
import { RequireAuth } from '@/components/RequireAuth';
import { LearnerHeader } from './LearnerHeader';
import { LogoutModal } from './LogoutModal';
import s from './LearnerLayout.module.css';

/** Khung chung các màn người học (yêu cầu đăng nhập). */
export function LearnerLayout({ children }: { children: React.ReactNode }) {
  const [logout, setLogout] = useState(false);
  return (
    <RequireAuth>
      <div className={s.page}>
        <div className={s.scroll}>
          <LearnerHeader onOpenLogout={() => setLogout(true)} />
          <main className={s.main}>{children}</main>
        </div>
        {/* A-IELTS chatbot — màn chat dựng ở giai đoạn A-IELTS. */}
        <a href="/a-ielts" className={s.bot} aria-label="Trợ lý A-IELTS">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/figma/chatbot.svg" alt="" width={80} height={93} />
        </a>
        <LogoutModal open={logout} onClose={() => setLogout(false)} />
      </div>
    </RequireAuth>
  );
}
