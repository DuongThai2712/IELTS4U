'use client';
import { useEffect, useState } from 'react';
import { Modal } from '@/components/Modal';
import { api, ApiError } from '@/lib/api';
import { REASONS_FOR, reportReason, TARGET_LABEL, type ReportTarget } from '@/lib/content';
import s from './ReportDialog.module.css';

/* eslint-disable @next/next/no-img-element */
export interface ReportTargetInfo { type: ReportTarget; id: string; title: string; meta: string }

/** MD11 · Báo cáo vi phạm (người học) (2029:1736). */
export function ReportDialog({ target, onClose, onDone }: { target: ReportTargetInfo | null; onClose: () => void; onDone: (msg: string) => void }) {
  const reasons = target ? REASONS_FOR[target.type] : [];
  const [reason, setReason] = useState('');
  const [detail, setDetail] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setReason(target ? REASONS_FOR[target.type][0] : '');
    setDetail('');
    setErr('');
  }, [target]);

  const send = async () => {
    if (!target) return;
    setBusy(true);
    setErr('');
    try {
      await api('/reports', { method: 'POST', body: { target_type: target.type, target_id: target.id, reason_code: reason, detail: detail.trim() || null } });
      onDone('✓  Đã gửi báo cáo tới Moderator');
    } catch (e) {
      if (e instanceof ApiError && e.code === 'ALREADY_REPORTED') onDone('Bạn đã báo cáo nội dung này rồi');
      else setErr(e instanceof ApiError ? Object.values(e.fields)[0] ?? e.message : 'Không gửi được báo cáo. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={!!target} onClose={onClose} label="Báo cáo vi phạm" busy={busy}>
      {target && (
        <div className={s.dlg}>
          <div className={s.title}>
            <span className={s.icon}><img src="/figma/m2/r-circle.svg" alt="" width={44} height={44} /><img src="/figma/m2/r-x.svg" alt="" width={13.8} height={13.8} className={s.x} /></span>
            <h2>Báo cáo vi phạm</h2>
          </div>
          <div className={s.head}>
            <img src="/figma/m2/r-box.svg" alt="" width={524.8} height={62.4} className={s.box} />
            <span className={s.pill}>{TARGET_LABEL[target.type]}</span>
            <b>{target.title}</b>
            <span className={s.meta}>{target.meta}</span>
          </div>
          <p className={s.label} style={{ top: 184 }}>Lý do chính</p>
          <div className={s.reasons} role="radiogroup" aria-label="Lý do chính">
            {reasons.map((k) => (
              <label key={k} className={s.radio}>
                <input type="radio" name="report-reason" checked={reason === k} onChange={() => setReason(k)} />
                <span className={s.ring}><img src="/figma/m2/r-radio-off.svg" alt="" width={23.64} height={24.31} />{reason === k && <img src="/figma/m2/r-radio-dot.svg" alt="" width={10} height={10.32} className={s.dot} />}</span>
                <span className={reason === k ? s.on : undefined}>{reportReason(k)}</span>
              </label>
            ))}
          </div>
          <p className={s.label} style={{ top: 382 }}>Mô tả thêm (không bắt buộc)</p>
          <textarea className={s.area} value={detail} onChange={(e) => setDetail(e.target.value.slice(0, 1000))} placeholder="Mô tả vi phạm......" aria-label="Mô tả thêm" />
          <p className={s.hint}>Báo cáo được gửi tới Moderator, người bị báo cáo không biết bạn là ai.</p>
          {err && <p className={s.err}>{err}</p>}
          <button type="button" className={s.cancel} onClick={onClose} disabled={busy}>Hủy</button>
          <button type="button" className={`${s.send} ${reason ? s.sendOn : ''}`} onClick={() => void send()} disabled={busy || !reason} aria-busy={busy}>Gửi báo cáo</button>
        </div>
      )}
    </Modal>
  );
}
