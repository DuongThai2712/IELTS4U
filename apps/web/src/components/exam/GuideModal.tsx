'use client';
import { Button } from '@/components/Button';
import { Modal } from '@/components/Modal';
import s from './GuideModal.module.css';

/* eslint-disable @next/next/no-img-element */
const STEPS: [string, string][] = [
  ['Chọn bài thi', 'Chọn đề phù hợp và xem thời lượng'],
  ['Làm bài đúng thời gian', 'Theo dõi đồng hồ và phân bố thời gian hợp lý'],
  ['Theo dõi đáp án', 'Kiểm tra câu trả lời và trạng thái lưu bài'],
  ['Kiểm tra và nộp bài', 'Rà soát đáp án trước khi xác nhận nộp'],
];

/** Hướng dẫn làm bài thi — mở từ "Xem hướng dẫn →" ở SCR21. */
export function GuideModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} label="Hướng dẫn làm bài thi">
      <div className={s.box}>
        <div className={s.head}>
          <span className={s.badge}><img src="/figma/m1/guide-clipboard.svg" alt="" /></span>
          <div>
            <h2 className={s.title}>Hướng dẫn làm bài thi</h2>
            <p className={s.sub}>Đọc nhanh trước khi bắt đầu nhé!</p>
          </div>
        </div>
        <div className={s.line} />
        <ol className={s.steps}>
          {STEPS.map(([t, d], i) => (
            <li key={t} className={s.step}>
              <span className={s.num}><img src="/figma/m1/guide-dot.svg" alt="" /><span>{i + 1}</span></span>
              <div>
                <h3>{t}</h3>
                <p>{d}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className={s.foot}>
          <div className={s.note}>
            <div className={s.noteHead}><img src="/figma/m1/guide-alert.svg" alt="" width={15} height={15} />Lưu ý</div>
            <p>Hãy kiểm tra đáp án trước khi nộp bài và đọc kỹ thông báo xác nhận</p>
          </div>
          <Button size="S" width={156} onClick={onClose}>Đã hiểu</Button>
        </div>
      </div>
    </Modal>
  );
}
