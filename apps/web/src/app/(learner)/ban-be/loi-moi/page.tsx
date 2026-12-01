'use client';
import { useCallback, useEffect, useState } from 'react';
import { showActionError } from '@/components/GlobalToasts';
import { ago, Avatar, ConfirmDialog, FriendsShell, useToast, type UserCard } from '@/components/m6/Social';
import { api } from '@/lib/api';
import { useRealtimeEvent } from '@/lib/realtime';
import s from './page.module.css';

interface Req { id: string; created_at: string; user: UserCard }
interface Res { data: Req[]; meta: { counts: { received: number; sent: number } } }

/** SCR-18 · Lời mời kết bạn: Đã nhận (132:294) và Đã gửi (2024:672); MD-08 thu hồi (132:430). */
export default function FriendRequests() {
  const [dir, setDir] = useState<'received' | 'sent'>('received');
  const [q, setQ] = useState('');
  const [res, setRes] = useState<Res | null>(null);
  const [friends, setFriends] = useState<number | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [cancel, setCancel] = useState<Req | null>(null);
  const [, toast, toastEl] = useToast();

  const load = useCallback(() => {
    api<Res>(`/friend-requests?direction=${dir}&q=${encodeURIComponent(q.trim())}`).then(setRes).catch(() => showActionError());
    api<{ meta: { friends: number } }>('/friends?page_size=1').then((r) => setFriends(r.meta.friends)).catch(() => {});
  }, [dir, q]);
  useEffect(() => {
    const t = setTimeout(load, q ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, q]);
  useRealtimeEvent('notification.new', load);
  useRealtimeEvent('poll', load);

  const act = async (r: Req, path: string, method: string, msg: string) => {
    setBusy(r.id);
    try {
      await api(path, { method });
      toast(msg);
      setCancel(null);
      load();
    } catch {
      showActionError();
    } finally {
      setBusy(null);
    }
  };
  const c = res?.meta.counts;

  return (
    <FriendsShell counts={{ friends, requests: c?.received ?? null }} search={q} onSearch={setQ}>
      <div className={s.sub} role="tablist" aria-label="Lời mời">
        <button type="button" role="tab" aria-selected={dir === 'received'} className={dir === 'received' ? s.on : undefined} onClick={() => setDir('received')}>Đã nhận{c ? ` (${c.received})` : ''}</button>
        <button type="button" role="tab" aria-selected={dir === 'sent'} className={dir === 'sent' ? s.on : undefined} onClick={() => setDir('sent')}>Đã gửi{c ? ` (${c.sent})` : ''}</button>
      </div>
      <div className={s.divider} />
      <ul className={s.list}>
        {res && res.data.length === 0 && <li className={s.none}>{dir === 'received' ? 'Chưa có lời mời kết bạn nào.' : 'Bạn chưa gửi lời mời nào.'}</li>}
        {res?.data.map((r) => (
          <li key={r.id} className={s.card}>
            <span className={s.av}><Avatar user={r.user} size={50} /></span>
            <b className={s.name}>{r.user.name}</b>
            <p className={s.when}>{dir === 'received' ? 'Gửi' : 'Đã gửi'} {ago(r.created_at)}</p>
            {dir === 'received' ? (
              <>
                <button type="button" className={s.accept} disabled={busy === r.id} onClick={() => void act(r, `/friend-requests/${r.id}/accept`, 'POST', `Bạn và ${r.user.name} đã là bạn bè`)}>Chấp nhận</button>
                <button type="button" className={s.decline} disabled={busy === r.id} onClick={() => void act(r, `/friend-requests/${r.id}/decline`, 'POST', 'Đã từ chối lời mời')}>Từ chối</button>
              </>
            ) : (
              <button type="button" className={s.withdraw} disabled={busy === r.id} onClick={() => setCancel(r)}>Thu hồi</button>
            )}
          </li>
        ))}
      </ul>
      <ConfirmDialog open={!!cancel} busy={!!busy} title={`Thu hồi lời mời gửi tới ${cancel?.user.name ?? ''}?`} text={`${cancel?.user.name ?? ''} sẽ không còn thấy lời mời này.`} cancel="Gửi lại" ok="Thu hồi"
        onCancel={() => setCancel(null)} onOk={() => cancel && void act(cancel, `/friend-requests/${cancel.id}`, 'DELETE', 'Đã thu hồi lời mời')} />
      {toastEl}
    </FriendsShell>
  );
}
