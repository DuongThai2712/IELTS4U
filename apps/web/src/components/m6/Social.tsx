'use client';
/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { showActionError } from '@/components/GlobalToasts';
import { ReportDialog, type ReportTargetInfo } from '@/components/m2/ReportDialog';
import { Modal } from '@/components/Modal';
import { Toast } from '@/components/Toast';
import { api } from '@/lib/api';
import s from './Social.module.css';

export type Relation = 'NONE' | 'REQUEST_SENT' | 'REQUEST_RECEIVED' | 'FRIENDS' | 'SELF';
export interface UserCard { id: string; name: string; avatar_url: string | null }

/** Ảnh đại diện; chưa có ảnh → hình tròn màu cố định theo người dùng (bảng màu Figma SCR-16/17). */
const PALETTE = ['#a06969', '#55958d', '#c47f2c', '#2f2cc4', '#b02cc4', '#c94070', '#edc2a4', '#f0d27e'];
export function Avatar({ user, size, online }: { user: { id: string; avatar_url: string | null } | null; size: number; online?: boolean }) {
  const h = [...(user?.id ?? '')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  return (
    <span className={s.avatar} style={{ width: size, height: size, background: user?.avatar_url ? undefined : PALETTE[h % PALETTE.length] }}>
      {user?.avatar_url && <img src={user.avatar_url} alt="" width={size} height={size} />}
      {online && <i className={s.dot} />}
    </span>
  );
}

/** "2 giờ trước", "Hôm qua"… */
export function ago(iso: string): string {
  const sec = (Date.now() - new Date(iso).getTime()) / 1000;
  if (sec < 60) return 'vừa xong';
  if (sec < 3600) return `${Math.floor(sec / 60)} phút trước`;
  if (sec < 86400) return `${Math.floor(sec / 3600)} giờ trước`;
  const d = Math.floor(sec / 86400);
  return d === 1 ? 'Hôm qua' : d < 7 ? `${d} ngày trước` : d < 30 ? `${Math.floor(d / 7)} tuần trước` : new Date(iso).toLocaleDateString('vi-VN');
}

export function useToast(): [string, (m: string) => void, React.ReactNode] {
  const [t, setT] = useState('');
  const show = (m: string) => {
    setT(m);
    setTimeout(() => setT(''), 3000);
  };
  return [t, show, t ? <Toast style={{ position: 'fixed', left: '50%', bottom: 43, transform: 'translateX(-50%)', zIndex: 200 }}>{t}</Toast> : null];
}

/** Khung "Bạn bè" (SCR-16/17/18): tiêu đề, 3 tab, ô tìm theo tên/email (trừ tab Tìm bạn). */
export function FriendsShell({ counts, search, onSearch, children }: { counts: { friends: number | null; requests: number | null }; search?: string; onSearch?: (q: string) => void; children: React.ReactNode }) {
  const path = (usePathname() ?? '').replace(/\/+$/, '');
  const tab = path.endsWith('/tim') ? 'find' : path.endsWith('/loi-moi') ? 'req' : 'list';
  const n = (x: number | null) => (x === null ? '' : ` (${x})`);
  return (
    <div className={s.body}>
      <h1 className={s.title}>Bạn bè</h1>
      <div className={s.tabsRow}>
        <nav className={s.tabs} aria-label="Bạn bè">
          <Link href="/ban-be/" className={`${s.tab} ${s.tabFirst} ${tab === 'list' ? s.tabListOn : ''}`} aria-current={tab === 'list' ? 'page' : undefined}>Bạn bè{n(counts.friends)}</Link>
          <Link href="/ban-be/tim/" className={`${s.tab} ${tab === 'find' ? s.tabOn : ''}`} aria-current={tab === 'find' ? 'page' : undefined}>Tìm bạn</Link>
          <Link href="/ban-be/loi-moi/" className={`${s.tab} ${tab === 'req' ? s.tabOn : ''}`} aria-current={tab === 'req' ? 'page' : undefined}>Lời mời kết bạn{n(counts.requests)}</Link>
        </nav>
        {onSearch && (
          <label className={s.search}>
            <img src="/figma/m6/f-search.svg" alt="" width={16} height={16} />
            <input value={search ?? ''} onChange={(e) => onSearch(e.target.value)} placeholder="Tìm theo tên / email..." aria-label="Tìm theo tên hoặc email" maxLength={100} />
          </label>
        )}
      </div>
      <div className={s.divider} />
      {children}
    </div>
  );
}

/** Hộp xác nhận kiểu MD-04 / MD-08 (132:286, 132:430). */
export function ConfirmDialog({ open, title, text, cancel, ok, busy, onCancel, onOk }: { open: boolean; title: string; text: string; cancel: string; ok: string; busy?: boolean; onCancel: () => void; onOk: () => void }) {
  return (
    <Modal open={open} onClose={onCancel} label={title} busy={busy}>
      <div className={s.md}>
        <h2>{title}</h2>
        <p>{text}</p>
        <div className={s.mdActions}>
          <button type="button" className={s.mdCancel} onClick={onCancel} disabled={busy}>{cancel}</button>
          <button type="button" className={s.mdOk} onClick={onOk} disabled={busy} aria-busy={busy || undefined}>{ok}</button>
        </div>
      </div>
    </Modal>
  );
}

interface Profile extends UserCard { relation: Relation; request_id: string | null; bio: string | null; target_band: string | null; streak_days: number; joined_at: string | null; is_online: boolean | null }

/**
 * "Xem hồ sơ" (vòng 25 ý 4): hộp thoại theo khung MD — ảnh, tên, giới thiệu, band mục tiêu, streak,
 * nút hành động theo quan hệ. Không hiện email.
 */
export function ProfileDialog({ userId, onClose, onChanged }: { userId: string | null; onClose: () => void; onChanged?: () => void }) {
  const router = useRouter();
  const [p, setP] = useState<Profile | null>(null);
  const [busy, setBusy] = useState(false);
  const load = (id: string) => api<Profile>(`/users/${id}/profile`).then(setP).catch(() => { showActionError(); onClose(); });
  useEffect(() => {
    setP(null);
    if (userId) void load(userId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);
  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
      if (userId) await load(userId);
      onChanged?.();
    } catch (x) {
      void x;
      showActionError();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={!!userId} onClose={onClose} label="Hồ sơ">
      <div className={s.profile}>
        {!p ? <p className={s.muted}>Đang tải…</p> : (
          <>
            <div className={s.pHead}>
              <Avatar user={p} size={96} online={p.is_online === true} />
              <div>
                <h2>{p.name}</h2>
                <p className={s.muted}>{[p.is_online === null ? null : p.is_online ? 'Online' : 'Offline', `Streak ${p.streak_days} ngày`, p.target_band ? `Band mục tiêu ${p.target_band}` : null].filter(Boolean).join(' · ')}</p>
              </div>
            </div>
            <p className={s.bio}>{p.bio?.trim() || 'Người này chưa viết giới thiệu.'}</p>
            <div className={s.mdActions}>
              <button type="button" className={s.mdCancel} onClick={onClose}>Đóng</button>
              {p.relation === 'FRIENDS' && <button type="button" className={s.primary} disabled={busy} onClick={() => void act(async () => { const c = await api<{ id: string }>('/conversations', { method: 'POST', body: { user_id: p.id } }); router.push(`/tin-nhan/${c.id}/`); })}>Nhắn tin</button>}
              {p.relation === 'NONE' && <button type="button" className={s.primary} disabled={busy} onClick={() => void act(() => api('/friend-requests', { method: 'POST', body: { to_user_id: p.id } }))}>Kết bạn</button>}
              {p.relation === 'REQUEST_SENT' && <button type="button" className={s.mdOk} disabled={busy} onClick={() => void act(() => api(`/friend-requests/${p.request_id}`, { method: 'DELETE' }))}>Thu hồi lời mời</button>}
              {p.relation === 'REQUEST_RECEIVED' && <button type="button" className={s.primary} disabled={busy} onClick={() => void act(() => api(`/friend-requests/${p.request_id}/accept`, { method: 'POST' }))}>Chấp nhận lời mời</button>}
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

/**
 * Menu "⋯" của một người bạn (SCR-16 116:822): Xem hồ sơ · Báo cáo · Hủy kết bạn (MD-04).
 * Dùng chung cho nút "Khác" (SCR-17) và nút "⋯" trên khung chat (ý 6, 10).
 */
export function FriendMenu({ user, onUnfriended, trigger, className }: { user: UserCard; onUnfriended?: () => void; trigger: (open: boolean, toggle: () => void) => React.ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  const [profile, setProfile] = useState<string | null>(null);
  const [report, setReport] = useState<ReportTargetInfo | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [, toast, toastEl] = useToast();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent | KeyboardEvent) => (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) && setOpen(false);
    document.addEventListener('mousedown', h);
    document.addEventListener('keydown', h);
    return () => {
      document.removeEventListener('mousedown', h);
      document.removeEventListener('keydown', h);
    };
  }, [open]);
  const unfriend = async () => {
    setBusy(true);
    try {
      await api(`/friends/${user.id}`, { method: 'DELETE' });
      setConfirm(false);
      toast(`Đã hủy kết bạn với ${user.name}`);
      onUnfriended?.();
    } catch {
      showActionError();
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={`${s.menuWrap} ${className ?? ''}`} ref={box}>
      {trigger(open, () => setOpen((o) => !o))}
      {open && (
        <div className={s.menu} role="menu">
          <button type="button" role="menuitem" onClick={() => (setOpen(false), setProfile(user.id))}>Xem hồ sơ</button>
          <button type="button" role="menuitem" onClick={() => (setOpen(false), setReport({ type: 'USER', id: user.id, title: user.name, meta: 'Người dùng' }))}>Báo cáo</button>
          <button type="button" role="menuitem" className={s.danger} onClick={() => (setOpen(false), setConfirm(true))}>Hủy kết bạn</button>
        </div>
      )}
      <ProfileDialog userId={profile} onClose={() => setProfile(null)} />
      <ReportDialog target={report} onClose={() => setReport(null)} onDone={(m) => (setReport(null), toast(m))} />
      <ConfirmDialog open={confirm} busy={busy} title={`Hủy kết bạn với ${user.name}?`} text="Hai bạn sẽ không còn thấy nhau trong danh sách bạn bè. Lịch sử tin nhắn được giữ lại nhưng không thể nhắn tiếp." cancel="Đóng" ok="Hủy kết bạn" onCancel={() => setConfirm(false)} onOk={() => void unfriend()} />
      {toastEl}
    </div>
  );
}
