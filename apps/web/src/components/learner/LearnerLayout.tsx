'use client';
import { useState } from 'react';
import { ChatPanel } from './ChatPanel';
import { RequireAuth } from '@/components/RequireAuth';
import { LearnerHeader } from './LearnerHeader';
import { LogoutModal } from './LogoutModal';
import s from './LearnerLayout.module.css';

/** Khung chung các màn người học (yêu cầu đăng nhập). */
export function LearnerLayout({ children }: { children: React.ReactNode }) {
  const [logout, setLogout] = useState(false);
  const [chat, setChat] = useState(false);
  return (
    <RequireAuth>
      <div className={s.page}>
        <div className={s.scroll}>
          <LearnerHeader onOpenLogout={() => setLogout(true)} />
          <main className={s.main}>{children}</main>
        </div>
        {/* A-IELTS chatbot: bấm để mở/đóng khung AI Assistant (479:636). */}
        <button type="button" className={s.bot} aria-label="Trợ lý A-IELTS" aria-expanded={chat} onClick={() => setChat((v) => !v)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/figma/chatbot.svg" alt="" width={80} height={93} />
        </button>
        {chat && <ChatPanel onClose={() => setChat(false)} />}
        <LogoutModal open={logout} onClose={() => setLogout(false)} />
      </div>
    </RequireAuth>
  );
}
