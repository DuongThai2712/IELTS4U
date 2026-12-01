'use client';
/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { showActionError } from '@/components/GlobalToasts';
import { Avatar, FriendMenu, FriendsShell, type UserCard } from '@/components/m6/Social';
import { StateInner } from '@/components/state/StateScreen';
import { api } from '@/lib/api';
import { useRealtimeEvent } from '@/lib/realtime';
import s from './page.module.css';

interface Friend extends UserCard { streak_days: number; is_online: boolean }
interface Res { data: Friend[]; meta: { total: number; friends: number; requests: number } }

/** SCR-16 · Bạn bè · Danh sách bạn (116:728) và bản trống (116:953). */
export default function Friends() {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [res, setRes] = useState<Res | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');

  const load = useCallback(() => {
    api<Res>(`/friends?q=${encodeURIComponent(q.trim())}&page_size=50`).then((x) => (setRes(x), setState('ok'))).catch(() => setState('error'));
  }, [q]);
  useEffect(() => {
    const t = setTimeout(load, q ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, q]);
  // Bạn mới, hủy kết bạn, ai đó vừa online → tải lại; không có realtime thì cứ 5 giây.
  useRealtimeEvent('friend.added', load);
  useRealtimeEvent('friend.removed', load);
  useRealtimeEvent('presence.changed', load);
  useRealtimeEvent('poll', load);
  useEffect(() => {
    const t = setInterval(load, 60000); // trạng thái offline sau 2 phút không hoạt động
    return () => clearInterval(t);
  }, [load]);

  const chat = async (id: string) => {
    try {
      const c = await api<{ id: string }>('/conversations', { method: 'POST', body: { user_id: id } });
      router.push(`/tin-nhan/${c.id}/`);
    } catch {
      showActionError();
    }
  };

  return (
    <FriendsShell counts={{ friends: res?.meta.friends ?? null, requests: res?.meta.requests ?? null }} search={q} onSearch={setQ}>
      {state === 'loading' && !res && <StateInner kind="loading" />}
      {state === 'error' && !res && <StateInner kind="error" />}
      {res && res.meta.friends === 0 && (
        <div className={s.empty}>
          <p>Bạn chưa có bạn học nào. Hãy tìm bạn để cùng ôn luyện!</p>
          <Link href="/ban-be/tim/" className={s.emptyBtn}>Tìm bạn</Link>
        </div>
      )}
      {res && res.meta.friends > 0 && res.data.length === 0 && <p className={s.none}>Không có bạn nào khớp “{q.trim()}”.</p>}
      {res && res.data.length > 0 && (
        <ul className={s.list}>
          {res.data.map((f) => (
            <li key={f.id} className={s.card}>
              <span className={s.av}><Avatar user={f} size={50} /></span>
              <b className={s.name}>{f.name}</b>
              <p className={s.meta}>
                Streak {f.streak_days} ngày <b>·</b> {f.is_online ? 'Online' : 'Offline'}
                <img src={f.is_online ? '/figma/m6/f-online.svg' : '/figma/m6/f-offline.svg'} alt="" width={14} height={14} />
              </p>
              <button type="button" className={s.chat} onClick={() => void chat(f.id)}>Nhắn tin</button>
              <FriendMenu user={f} onUnfriended={load} className={s.moreWrap} trigger={(open, toggle) => (
                <button type="button" className={`${s.more} ${open ? s.moreOn : ''}`} onClick={toggle} aria-haspopup="menu" aria-expanded={open} aria-label={`Thao tác với ${f.name}`}>
                  <img src="/figma/m6/f-dots.svg" alt="" width={41} height={37} />
                </button>
              )} />
            </li>
          ))}
        </ul>
      )}
    </FriendsShell>
  );
}
