'use client';
import { ChatPanel } from '@/components/learner/ChatPanel';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/Button';
import { TopBar } from '@/components/auth/TopBar';
import { LearnerHeader } from '@/components/learner/LearnerHeader';
import { LogoutModal } from '@/components/learner/LogoutModal';
import lay from '@/components/learner/LearnerLayout.module.css';
import { useAuth } from '@/lib/auth';
import s from './StateScreen.module.css';

export type StateKind = 'not-found' | 'error' | 'forbidden' | 'loading';

const CONTENT: Record<StateKind, { icon: string; title: string; text: string; action?: string }> = {
  'not-found': { icon: 'icon-nf', title: 'Không tìm thấy trang', text: 'Trang bạn tìm không tồn tại hoặc đã bị gỡ.', action: 'Về trang chủ' },
  error: { icon: 'icon-err', title: 'Đã xảy ra lỗi', text: 'Hệ thống đang gặp sự cố. Vui lòng thử lại sau ít phút.', action: 'Thử lại' },
  forbidden: { icon: 'icon-lock', title: 'Bạn không có quyền truy cập', text: 'Trang này chỉ dành cho tài khoản có vai trò phù hợp.', action: 'Về trang chủ' },
  loading: { icon: 'icon-load', title: 'Đang tải dữ liệu…', text: 'Vui lòng chờ trong giây lát.' },
};

/** Khối trạng thái (chỉ phần khung đứt) — dùng bên trong layout đã có header. */
export function StatePanel({ kind, onRetry }: { kind: StateKind; onRetry?: () => void }) {
  const c = CONTENT[kind];
  const router = useRouter();
  const { me } = useAuth();
  const act = () => (kind === 'error' ? (onRetry ? onRetry() : router.refresh()) : router.push(me ? '/trang-chu' : '/'));
  return (
    <section className={s.card} role={kind === 'loading' ? 'status' : kind === 'error' ? 'alert' : undefined} aria-live={kind === 'loading' ? 'polite' : undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/figma/st/${c.icon}.svg`} alt="" width={80} height={80} className={[s.icon, kind === 'loading' ? s.spin : ''].join(' ')} />
      <h1 className={s.title}>{c.title}</h1>
      <p className={s.text}>{c.text}</p>
      {c.action && (
        <div className={s.action}>
          <Button size="M" width={244} onClick={act}>{c.action}</Button>
        </div>
      )}
    </section>
  );
}

/** Trang trạng thái đầy đủ (ST01–ST04): header A nếu đã đăng nhập, thanh logo của khách nếu chưa. */
export function StateScreen({ kind, onRetry }: { kind: StateKind; onRetry?: () => void }) {
  const { me, ready } = useAuth();
  const [logout, setLogout] = useState(false);
  const [chat, setChat] = useState(false);
  return (
    <div className={s.page}>
      <div className={s.scroll}>
        {ready && me ? <LearnerHeader onOpenLogout={() => setLogout(true)} /> : <div className={s.guestBar}><TopBar /></div>}
        <main className={s.main}><StatePanel kind={kind} onRetry={onRetry} /></main>
      </div>
      {ready && me && (
        <>
          <button type="button" className={lay.bot} aria-label="Trợ lý A-IELTS" aria-expanded={chat} onClick={() => setChat((v) => !v)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/figma/chatbot.svg" alt="" width={80} height={93} />
          </button>
          {chat && <ChatPanel onClose={() => setChat(false)} />}
          <LogoutModal open={logout} onClose={() => setLogout(false)} />
        </>
      )}
    </div>
  );
}

/** StatePanel đặt trong vùng nội dung của layout (đã có header). */
export function StateInner({ kind }: { kind: StateKind }) {
  return <div className={s.inner}><StatePanel kind={kind} /></div>;
}
