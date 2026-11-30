'use client';
import { Modal } from '@/components/Modal';
import s from './FullTestConfirm.module.css';

/* eslint-disable @next/next/no-img-element */
/** MD04 · Xác nhận làm Full Test. */
export function FullTestConfirm({ open, onClose, onConfirm, busy, error }: { open: boolean; onClose: () => void; onConfirm: () => void; busy: boolean; error: string }) {
  return (
    <Modal open={open} onClose={onClose} label="Xác nhận làm Full Test" busy={busy}>
      <div className={s.box}>
        <div className={s.inner}>
          <div className={s.headBlock}>
            <img src="/figma/m1/md04-monitor.svg" alt="" width={50} height={50} />
            <div className={s.tip}>
              <img src="/figma/m1/md04-bulb.svg" alt="" width={24} height={24} />
              <p>Phù hợp cho việc cải thiện sự chính xác và dùng thời gian cho từng phần</p>
            </div>
          </div>
          <div className={s.info}>
            <b>Thông tin bài thi</b>
            <ul>
              <li>Bài thi bao gồm 4 phần: Nghe, Đọc, Viết, Nói</li>
              <li>Bài thi sẽ mất khoảng 3 giờ để hoàn thành (tương đương với bài thi IELTS thực tế)</li>
            </ul>
          </div>
          {error && <p className={s.err} role="alert">{error}</p>}
          <div className={s.confirm}>
            <p>Hãy xác nhận nếu bạn muốn tiếp tục</p>
            <button type="button" className={s.btn} onClick={onConfirm} disabled={busy} aria-busy={busy || undefined}>Xác nhận</button>
          </div>
        </div>
        <button type="button" className={s.close} onClick={onClose} aria-label="Đóng" disabled={busy}><img src="/figma/m1/md04-close.svg" alt="" /></button>
      </div>
    </Modal>
  );
}
