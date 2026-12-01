'use client';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { ChatPanel } from './ChatPanel';
import { RequireAuth } from '@/components/RequireAuth';
import { RealtimeProvider } from '@/lib/realtime';
import { LearnerHeader } from './LearnerHeader';
import { LogoutModal } from './LogoutModal';
import s from './LearnerLayout.module.css';

/** Khung chung các màn người học (yêu cầu đăng nhập). */
export function LearnerLayout({ children }: { children: React.ReactNode }) {
  const [logout, setLogout] = useState(false);
  const [chat, setChat] = useState(false);
  // SCR-20: nút A-IELTS nằm góc dưới trái để không che nút "Gửi" của khung chat (140:561).
  const inChat = /^\/tin-nhan\/[^/]+/.test(usePathname() ?? '');
  return (
    <RequireAuth>
      <RealtimeProvider>
      <div className={s.page}>
        <div className={s.scroll}>
          <LearnerHeader onOpenLogout={() => setLogout(true)} />
          <main className={s.main}>{children}</main>
        </div>
        {/* A-IELTS chatbot: bấm để mở/đóng khung AI Assistant (479:636). */}
        <button type="button" className={inChat ? `${s.bot} ${s.botLeft}` : s.bot} aria-label="Trợ lý A-IELTS" aria-expanded={chat} onClick={() => setChat((v) => !v)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/figma/chatbot.svg" alt="" width={80} height={93} />
        </button>
        {chat && <ChatPanel onClose={() => setChat(false)} />}
        <LogoutModal open={logout} onClose={() => setLogout(false)} />
      </div>
      </RealtimeProvider>
    </RequireAuth>
  );
}
