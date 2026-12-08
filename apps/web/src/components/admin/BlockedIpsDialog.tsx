'use client';
import { useEffect, useState } from 'react';
import { Modal } from '@/components/Modal';
import { api } from '@/lib/api';
import s from './AdminForm.module.css';

interface Block { id: string; cidr: string; reason: string; expires_at: string | null; created_at: string }
const fmt = (iso: string) => new Date(iso).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric', hour12: false });

/** Danh sách IP đang bị chặn — mở từ thẻ chỉ số "IP bị chặn" (SCR39, chủ dự án duyệt vòng 20). */
export function BlockedIpsDialog({ open, onClose, onChanged }: { open: boolean; onClose: () => void; onChanged: () => void }) {
  const [rows, setRows] = useState<Block[] | null>(null);
  const [busy, setBusy] = useState('');
  const load = () =>
    api<{ data: Block[] }>('/admin/security/ip-blocks').then((r) => setRows(r.data.filter((b) => !b.expires_at || new Date(b.expires_at).getTime() > Date.now())));
  useEffect(() => {
    if (open) void load();
  }, [open]);
  async function unblock(id: string) {
    setBusy(id);
    try {
      await api(`/admin/security/ip-blocks/${id}`, { method: 'DELETE' });
      await load();
      onChanged();
    } finally {
      setBusy('');
    }
  }
  return (
    <Modal open={open} onClose={onClose} label="IP đang bị chặn">
      <div className={s.box}>
        <h2 className={s.title}>IP ĐANG BỊ CHẶN</h2>
        <div className={`${s.card} ${s.scroll}`}>
          {rows === null ? (
            <p className={s.empty}>Đang tải dữ liệu…</p>
          ) : rows.length === 0 ? (
            <p className={s.empty}>Không có IP nào đang bị chặn.</p>
          ) : (
            <div className={s.list}>
              {rows.map((b) => (
                <div key={b.id} className={s.item}>
                  <div className={s.itemMain}>
                    <strong>{b.cidr}</strong>
                    <span>{b.reason} · {b.expires_at ? `đến ${fmt(b.expires_at)}` : 'vĩnh viễn'}</span>
                  </div>
                  <button type="button" className={s.unblock} onClick={() => unblock(b.id)} disabled={busy === b.id}>Bỏ chặn</button>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className={s.actions}>
          <button type="button" className={s.cancel} onClick={onClose}>Đóng</button>
        </div>
      </div>
    </Modal>
  );
}
