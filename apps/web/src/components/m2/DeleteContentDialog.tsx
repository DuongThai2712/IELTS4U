'use client';
import { useEffect, useState } from 'react';
import { Modal } from '@/components/Modal';
import { STATUS_LABEL, vnNum, type DisplayStatus } from '@/lib/content';
import s from './DeleteContentDialog.module.css';

/* eslint-disable @next/next/no-img-element */
/** SCR31 · Xóa tài liệu (396:1174). Nút "Xóa tài liệu" chỉ bật khi đã tích "Tôi hiểu…". */
export function DeleteContentDialog({ item, busy, onClose, onConfirm }: {
  item: { title: string; status: string; display_status: DisplayStatus; usage_count: number } | null;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const [agree, setAgree] = useState(false);
  useEffect(() => setAgree(false), [item]);
  const approved = item?.status === 'APPROVED';
  return (
    <Modal open={!!item} onClose={onClose} label="Xóa tài liệu" busy={busy}>
      {item && (
        <div className={s.scr31}>
          <span className={s.dIcon}>
            <img src="/figma/m2/d-circle.svg" alt="" width={44} height={44} />
            <img src="/figma/m2/d-alert.svg" alt="" width={21.8} height={19.8} className={s.dAlert} />
          </span>
          <div className={s.dInfo}>
            <b>{item.title}</b>
            <span>{STATUS_LABEL[item.display_status]}{approved ? ` · ${vnNum(item.usage_count)} lượt dùng` : ''}</span>
          </div>
          <p className={s.dWarn}>
            {approved
              ? 'Tài liệu đang hiển thị cho người học và sẽ bị gỡ khỏi thư viện. Lịch sử làm bài của người học vẫn được giữ.'
              : item.status === 'PENDING'
                ? 'Tài liệu sẽ rời hàng chờ duyệt và bị xóa vĩnh viễn cùng tệp đính kèm.'
                : 'Tài liệu sẽ bị xóa vĩnh viễn cùng tệp đính kèm.'}
          </p>
          <label className={s.dAgree}>
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            <span className={s.dBox}><img src="/figma/m2/d-check.svg" alt="" width={24} height={24} />{agree && <i aria-hidden="true">✓</i>}</span>
            {approved ? 'Tôi hiểu tài liệu sẽ bị gỡ và không thể khôi phục.' : 'Tôi hiểu tài liệu sẽ bị xóa và không thể khôi phục.'}
          </label>
          <button type="button" className={s.dCancel} onClick={onClose} disabled={busy}>Hủy</button>
          <button type="button" className={`${s.dDelete} ${agree ? s.dDeleteOn : ''}`} onClick={onConfirm} disabled={!agree || busy} aria-busy={busy}>Xóa tài liệu</button>
        </div>
      )}
    </Modal>
  );
}
