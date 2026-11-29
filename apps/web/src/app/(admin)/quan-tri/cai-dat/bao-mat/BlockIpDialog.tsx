'use client';
import { useState } from 'react';
import { Modal } from '@/components/Modal';
import { api, ApiError } from '@/lib/api';
import s from '@/components/admin/AdminForm.module.css';

/* eslint-disable @next/next/no-img-element */
const DURATIONS = [
  { v: '1', label: '1 giờ' },
  { v: '24', label: '24 giờ' },
  { v: '168', label: '7 ngày' },
  { v: '720', label: '30 ngày' },
  { v: '0', label: 'Vĩnh viễn (đến khi bỏ chặn)' },
];

/** "+ Chặn IP thủ công" (SCR39). */
export function BlockIpDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const [cidr, setCidr] = useState('');
  const [reason, setReason] = useState('');
  const [hours, setHours] = useState('24');
  const [errs, setErrs] = useState<{ cidr?: string; reason?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);

  const close = () => {
    if (busy) return;
    setCidr('');
    setReason('');
    setHours('24');
    setErrs({});
    onClose();
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const next: typeof errs = {};
    if (!cidr.trim()) next.cidr = 'Vui lòng nhập địa chỉ IP hoặc dải IP';
    if (!reason.trim()) next.reason = 'Vui lòng nhập lý do';
    setErrs(next);
    if (next.cidr || next.reason) return;
    setBusy(true);
    try {
      const h = Number(hours);
      await api('/admin/security/ip-blocks', { method: 'POST', body: { cidr: cidr.trim(), reason: reason.trim(), expires_at: h ? new Date(Date.now() + h * 3600e3).toISOString() : null } });
      setBusy(false);
      close();
      onDone();
    } catch (err) {
      const f = err instanceof ApiError ? err.body.details?.fields : undefined;
      setErrs(f ? { cidr: f.cidr, reason: f.reason } : { form: err instanceof ApiError ? err.message : 'Không thể chặn IP. Vui lòng thử lại.' });
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={close} label="Chặn IP thủ công" busy={busy}>
      <form className={s.box} onSubmit={submit} noValidate>
        <h2 className={s.title}>CHẶN IP THỦ CÔNG</h2>
        <div className={s.card}>
          <div className={s.field}>
            <label htmlFor="blk-ip">Địa chỉ IP hoặc dải IP</label>
            <input id="blk-ip" value={cidr} onChange={(e) => setCidr(e.target.value)} placeholder="113.161.10.20 hoặc 113.161.0.0/16" maxLength={64} aria-invalid={!!errs.cidr} autoComplete="off" spellCheck={false} />
            {errs.cidr ? <p className={s.err} role="alert">{errs.cidr}</p> : <p className={s.hint}>Hỗ trợ IPv4, IPv6 và dải CIDR.</p>}
          </div>
          <div className={s.field}>
            <label htmlFor="blk-reason">Lý do</label>
            <input id="blk-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} aria-invalid={!!errs.reason} />
            {errs.reason && <p className={s.err} role="alert">{errs.reason}</p>}
          </div>
          <div className={s.field}>
            <label htmlFor="blk-dur">Thời hạn</label>
            <select id="blk-dur" value={hours} onChange={(e) => setHours(e.target.value)}>
              {DURATIONS.map((d) => (
                <option key={d.v} value={d.v}>{d.label}</option>
              ))}
            </select>
          </div>
        </div>
        <div className={s.warn}>
          <span className={s.warnIcon}><img src="/figma/admin/alert-triangle.svg" alt="" width={24} height={24} /></span>
          <p>Mọi yêu cầu từ IP này sẽ bị từ chối, kể cả người dùng đang đăng nhập.</p>
        </div>
        {errs.form && <p className={`${s.err} ${s.formErr}`} role="alert">{errs.form}</p>}
        <div className={s.actions}>
          <button type="button" className={s.cancel} onClick={close} disabled={busy}>Hủy</button>
          <button type="submit" className={s.ok} disabled={busy} aria-busy={busy || undefined}>Chặn IP</button>
        </div>
      </form>
    </Modal>
  );
}
