'use client';
/* eslint-disable @next/next/no-img-element */
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { showActionError } from '@/components/GlobalToasts';
import { Avatar, ConfirmDialog, FriendMenu, FriendsShell, useToast, type Relation, type UserCard } from '@/components/m6/Social';
import { api, ApiError } from '@/lib/api';
import { useSearchQueryParam } from '@/lib/searchParam';
import s from './page.module.css';

interface Found extends UserCard { relation: Relation; request_id: string | null; target_band: string | null }
const REL: Record<Relation, string> = { NONE: 'Chưa là bạn', REQUEST_SENT: 'Đã gửi lời mời', REQUEST_RECEIVED: 'Đã nhận được lời mời', FRIENDS: 'Bạn bè', SELF: '' };

/** SCR-17 · Tìm bạn (116:826) và trạng thái chưa tìm (116:904). Email phải gõ đúng toàn bộ mới tìm thấy (chống thu thập). */
export default function FindFriends() {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<Found[] | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [cancel, setCancel] = useState<Found | null>(null);
  const [counts, setCounts] = useState<{ friends: number | null; requests: number | null }>({ friends: null, requests: null });
  const [, toast, toastEl] = useToast();

  useEffect(() => {
    api<{ meta: { friends: number; requests: number } }>('/friends?page_size=1').then((r) => setCounts({ friends: r.meta.friends, requests: r.meta.requests })).catch(() => {});
  }, []);

  const find = async (raw: string) => {
    const term = raw.trim();
    if (term.length < 2) return setErr('Nhập ít nhất 2 ký tự');
    setErr('');
    try {
      setRows((await api<{ data: Found[] }>(`/users/search?q=${encodeURIComponent(term)}`)).data);
    } catch (x) {
      setErr(x instanceof ApiError ? x.message : 'Không tìm được. Vui lòng thử lại.');
    }
  };
  const search = (e: React.FormEvent) => {
    e.preventDefault();
    void find(q);
  };
  // "Xem thêm ›" ở DD11 mở màn này với ?q=... và tìm ngay.
  useSearchQueryParam((v) => (setQ(v), void find(v)));
  const patch = (id: string, p: Partial<Found>) => setRows((r) => r?.map((x) => (x.id === id ? { ...x, ...p } : x)) ?? null);
  const run = async (u: Found, fn: () => Promise<void>) => {
    setBusy(u.id);
    try {
      await fn();
    } catch (x) {
      if (x instanceof ApiError && x.status === 409) toast(x.message); else showActionError();
    } finally {
      setBusy(null);
    }
  };
  const add = (u: Found) => run(u, async () => {
    const r = await api<{ id: string; relation: Relation }>('/friend-requests', { method: 'POST', body: { to_user_id: u.id } });
    patch(u.id, { relation: r.relation, request_id: r.relation === 'REQUEST_SENT' ? r.id : null });
    toast(r.relation === 'FRIENDS' ? `Bạn và ${u.name} đã là bạn bè` : `Đã gửi lời mời tới ${u.name}`);
  });
  const withdraw = async () => {
    if (!cancel) return;
    const u = cancel;
    await run(u, async () => {
      await api(`/friend-requests/${u.request_id}`, { method: 'DELETE' });
      patch(u.id, { relation: 'NONE', request_id: null });
      setCancel(null);
      toast('Đã thu hồi lời mời');
    });
  };
  const chat = (u: Found) => run(u, async () => {
    const c = await api<{ id: string }>('/conversations', { method: 'POST', body: { user_id: u.id } });
    router.push(`/tin-nhan/${c.id}/`);
  });

  return (
    <FriendsShell counts={counts}>
      <div className={s.wrap}>
        <form className={s.row} onSubmit={search} role="search">
          <label className={s.box}>
            <img src="/figma/m6/f-search-lg.svg" alt="" width={25} height={25} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tên, email hoặc mã người dùng" aria-label="Tìm bạn theo tên, email hoặc mã người dùng" maxLength={100} autoFocus />
          </label>
          <button type="submit" className={s.go}>Tìm</button>
        </form>
        {err && <p className={s.err} role="alert">{err}</p>}
        {rows === null && !err && (
          <p className={s.idle}><b>Chưa có dữ liệu tìm kiếm</b> Nhập từ khóa để bắt đầu tìm bạn.</p>
        )}
        {rows && rows.length === 0 && <p className={s.idle}><b>Không tìm thấy</b> Thử tên khác, hoặc nhập đúng toàn bộ email.</p>}
        {rows && rows.length > 0 && (
          <ul className={s.list}>
            {rows.map((u) => (
              <li key={u.id} className={s.item}>
                <Avatar user={u} size={56} />
                <div className={s.info}>
                  <b>{u.name}</b>
                  <p>Band mục tiêu {u.target_band ?? '—'} <strong>·</strong> {REL[u.relation]}</p>
                </div>
                <div className={s.actions}>
                  {u.relation === 'NONE' && <button type="button" className={s.primary} disabled={busy === u.id} onClick={() => void add(u)}>Kết bạn</button>}
                  {u.relation === 'REQUEST_SENT' && (<><span className={s.ghostText}>Đã gửi lời mời</span><button type="button" className={s.ghost} disabled={busy === u.id} onClick={() => setCancel(u)}>Thu hồi</button></>)}
                  {u.relation === 'REQUEST_RECEIVED' && <button type="button" className={s.primary} onClick={() => router.push('/ban-be/loi-moi/')}>Phản hồi lời mời</button>}
                  {u.relation === 'FRIENDS' && (
                    <>
                      <button type="button" className={s.primary} disabled={busy === u.id} onClick={() => void chat(u)}>Nhắn tin</button>
                      <FriendMenu user={u} onUnfriended={() => patch(u.id, { relation: 'NONE' })} trigger={(open, toggle) => <button type="button" className={s.ghost} onClick={toggle} aria-haspopup="menu" aria-expanded={open}>Khác</button>} />
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <ConfirmDialog open={!!cancel} busy={!!busy} title={`Thu hồi lời mời gửi tới ${cancel?.name ?? ''}?`} text={`${cancel?.name ?? ''} sẽ không còn thấy lời mời này.`} cancel="Gửi lại" ok="Thu hồi" onCancel={() => setCancel(null)} onOk={() => void withdraw()} />
      {toastEl}
    </FriendsShell>
  );
}
