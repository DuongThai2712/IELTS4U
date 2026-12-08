'use client';
import { useState } from 'react';
import { Modal } from '@/components/Modal';
import { api, ApiError } from '@/lib/api';
import s from './AdminForm.module.css';

/* eslint-disable @next/next/no-img-element */
/** Khóa / mở khóa tài khoản (sửa nhanh trên bảng SCR12, chỉ Admin). */
export function LockDialog({ user, onClose, onDone }: { user: { id: string; full_name: string; email: string; status: string } | null; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const locking = user?.status !== 'LOCKED';
  const close = () => {
    if (busy) return;
    setReason('');
    setErr('');
    onClose();
  };
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (locking && !reason.trim()) return setErr('Vui lòng nhập lý do');
    setBusy(true);
    try {
      await api(`/admin/users/${encodeURIComponent(user.id)}/${locking ? 'lock' : 'unlock'}`, { method: 'POST', body: locking ? { reason: reason.trim() } : {} });
      setBusy(false);
      close();
      onDone();
    } catch (x) {
      setErr(x instanceof ApiError ? x.body.details?.fields?.reason ?? x.message : 'Không thể thực hiện. Vui lòng thử lại.');
      setBusy(false);
    }
  }
  return (
    <Modal open={!!user} onClose={close} label={locking ? 'Khóa tài khoản' : 'Mở khóa tài khoản'} busy={busy}>
      <form className={s.box} onSubmit={submit} noValidate>
        <h2 className={s.title}>{locking ? 'KHÓA TÀI KHOẢN' : 'MỞ KHÓA TÀI KHOẢN'}</h2>
        <div className={s.card}>
          <div>
            <div className={s.who}>{user?.full_name}</div>
            <div className={s.whoSub}>{user?.email}</div>
          </div>
          {locking && (
            <div className={s.field}>
              <label htmlFor="lock-reason">Lý do</label>
              <input id="lock-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} aria-invalid={!!err} autoFocus />
            </div>
          )}
          {err && <p className={s.err} role="alert">{err}</p>}
        </div>
        {locking && (
          <div className={s.warn}>
            <span className={s.warnIcon}><img src="/figma/admin/alert-triangle.svg" alt="" width={24} height={24} /></span>
            <p>Mọi phiên đăng nhập của người dùng này sẽ bị thu hồi ngay.</p>
          </div>
        )}
        <div className={s.actions}>
          <button type="button" className={s.cancel} onClick={close} disabled={busy}>Hủy</button>
          <button type="submit" className={s.ok} disabled={busy} aria-busy={busy || undefined}>{locking ? 'Khóa' : 'Mở khóa'}</button>
        </div>
      </form>
    </Modal>
  );
}
