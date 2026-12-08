'use client';
import { useEffect, useState } from 'react';
import { Modal } from '@/components/Modal';
import { COURSE_STATUS_LABEL, vnNum, type CourseCard } from '@/lib/content';
import s from './DeleteContentDialog.module.css';

/* eslint-disable @next/next/no-img-element */
/** MD14 · Xóa khóa học (2029:1804) — cùng khung với SCR31. */
export function CourseDeleteDialog({ course, busy, onClose, onConfirm }: { course: CourseCard | null; busy: boolean; onClose: () => void; onConfirm: () => void }) {
  const [agree, setAgree] = useState(false);
  useEffect(() => setAgree(false), [course]);
  const live = course?.status === 'PUBLISHED';
  return (
    <Modal open={!!course} onClose={onClose} label="Xóa khóa học" busy={busy}>
      {course && (
        <div className={s.scr31}>
          <span className={s.dIcon}>
            <img src="/figma/m2/d-circle.svg" alt="" width={44} height={44} />
            <img src="/figma/m2/d-alert.svg" alt="" width={21.8} height={19.8} className={s.dAlert} />
          </span>
          <div className={s.dInfo}>
            <b>Khóa học: {course.title}</b>
            <span className={s.dInfoLeft}>{COURSE_STATUS_LABEL[course.status]} · {course.lesson_count} bài học · {vnNum(course.enroll_count)} học viên</span>
          </div>
          <p className={s.dWarn}>
            {live
              ? 'Khóa học đang hiển thị cho người học. Xóa sẽ gỡ toàn bộ bài giảng, video và bộ flashcard bên trong; tiến độ của học viên không thể khôi phục.'
              : 'Khóa học cùng toàn bộ bài giảng, video và bộ flashcard bên trong sẽ bị xóa.'}
          </p>
          <label className={s.dAgree}>
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            <span className={s.dBox}><img src="/figma/m2/d-check.svg" alt="" width={24} height={24} />{agree && <i aria-hidden="true">✓</i>}</span>
            Tôi hiểu khóa học sẽ bị xóa và không thể khôi phục.
          </label>
          <button type="button" className={s.dCancel} onClick={onClose} disabled={busy}>Hủy</button>
          <button type="button" className={`${s.dDelete} ${s.dDeleteWide} ${agree ? s.dDeleteOn : ''}`} onClick={onConfirm} disabled={!agree || busy} aria-busy={busy}>Xóa khóa học</button>
        </div>
      )}
    </Modal>
  );
}
