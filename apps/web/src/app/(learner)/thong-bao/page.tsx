'use client';
/* eslint-disable @next/next/no-img-element */
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { showActionError } from '@/components/GlobalToasts';
import { ago, Avatar, type UserCard } from '@/components/m6/Social';
import { StateInner } from '@/components/state/StateScreen';
import { api } from '@/lib/api';
import { useRealtime, useRealtimeEvent } from '@/lib/realtime';
import s from './page.module.css';

interface Note { id: string; type: string; text: string; link: string | null; actor: UserCard | null; read: boolean; created_at: string }
interface Res { data: Note[]; meta: { unread_count: number; next_cursor: string | null } }

/** Biểu tượng của thông báo hệ thống (NT-04/05/06 và các loại bổ sung dùng lại cùng kiểu — vòng 25 ý 12). */
const ICON: Record<string, [string, string]> = {
  CONTENT_APPROVED: ['n-check', '#f0ead8'], ATTEMPT_GRADED: ['n-check', '#f0ead8'], STUDY_REMINDER: ['n-check', '#f0ead8'],
  CONTENT_REJECTED: ['n-alert', '#fff0ee'], CONTENT_WARNING: ['n-alert', '#fff0ee'],
  ROLE_CHANGED: ['n-shield', '#eef0ff'],
};

/**
 * Màn Thông báo (118:1085). Nhãn "NT-xx" của Figma là chú thích cho người thiết kế nên không hiện (ý 11);
 * chấm cam = chưa đọc; bấm để đánh dấu đã đọc và mở màn liên quan.
 */
export default function Notifications() {
  const router = useRouter();
  const { refreshBadges } = useRealtime();
  const [rows, setRows] = useState<Note[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [unread, setUnread] = useState(0);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');

  const load = useCallback(() => {
    api<Res>('/notifications?limit=20').then((r) => (setRows(r.data), setCursor(r.meta.next_cursor), setUnread(r.meta.unread_count), setState('ok'))).catch(() => setState('error'));
  }, []);
  useEffect(load, [load]);
  useRealtimeEvent('notification.new', load);
  useRealtimeEvent('poll', load);

  const more = async () => {
    if (!cursor) return;
    const r = await api<Res>(`/notifications?limit=20&cursor=${encodeURIComponent(cursor)}`);
    setRows((x) => [...(x ?? []), ...r.data]);
    setCursor(r.meta.next_cursor);
  };
  const open = async (n: Note) => {
    if (!n.read) {
      setRows((x) => x?.map((y) => (y.id === n.id ? { ...y, read: true } : y)) ?? null);
      setUnread((u) => Math.max(0, u - 1));
      await api(`/notifications/${n.id}/read`, { method: 'POST' }).catch(() => {});
      refreshBadges();
    }
    if (n.link) router.push(n.link);
  };
  const readAll = async () => {
    try {
      await api('/notifications/read-all', { method: 'POST' });
      setRows((x) => x?.map((y) => ({ ...y, read: true })) ?? null);
      setUnread(0);
      refreshBadges();
    } catch {
      showActionError();
    }
  };

  return (
    <div className={s.body}>
      <div className={s.titleRow}>
        <h1>Thông báo</h1>
        {unread > 0 && <button type="button" className={s.all} onClick={() => void readAll()}>Đánh dấu tất cả là đã đọc</button>}
      </div>
      {state === 'loading' && <StateInner kind="loading" />}
      {state === 'error' && <StateInner kind="error" />}
      {rows && rows.length === 0 && <p className={s.empty}>Bạn chưa có thông báo nào.</p>}
      {rows && rows.length > 0 && (
        <ul className={s.list}>
          {rows.map((n) => {
            const icon = ICON[n.type];
            return (
              <li key={n.id}>
                <button type="button" className={n.read ? s.row : `${s.row} ${s.unread}`} onClick={() => void open(n)}>
                  {icon && !n.actor
                    ? <span className={s.badge} style={{ background: icon[1] }}><img src={`/figma/m6/${icon[0]}.svg`} alt="" width={28} height={28} /></span>
                    : <Avatar user={n.actor} size={54} />}
                  <span className={s.text}>
                    <b>{n.text}</b>
                    <time>{ago(n.created_at)}</time>
                  </span>
                  {!n.read && <img src="/figma/m6/n-dot.svg" alt="Chưa đọc" width={16} height={16} />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {cursor && <button type="button" className={s.more} onClick={() => void more()}>Xem thêm</button>}
      <div className={s.divider} />
    </div>
  );
}
