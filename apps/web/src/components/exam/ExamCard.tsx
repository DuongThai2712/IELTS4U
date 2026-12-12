/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { CoverImage } from '@/components/CoverImage';
import { SKILL_ICON, SKILL_LABEL, skillCount, splitTitle, type ExamSummary } from '@/lib/exams';
import s from './ExamCard.module.css';

/** Thẻ đề thi SCR21 (182:599) — cũng là khối "Đề thi gợi ý cho bạn" của SCR44. */
export function ExamCard({ e }: { e: ExamSummary }) {
  const [l1, l2] = splitTitle(e.title);
  return (
    <article className={s.card}>
      <div className={s.coverBox}>
        <CoverImage src={e.cover_url} />
      </div>
      <div className={s.info}>
        <Link href={`/thi-thu/${e.id}`} className={s.name}>{l2 ? `${l1}\n${l2}` : l1}</Link>
        {e.skills.map((k) => (
          <div key={k.skill} className={s.skill}>
            <img src={SKILL_ICON[k.skill]} alt="" />
            <span><b>{SKILL_LABEL[k.skill]}</b>: {skillCount(k)}</span>
          </div>
        ))}
        <div className={s.bar} role="progressbar" aria-label="Tiến độ" aria-valuenow={e.my_progress_percent ?? 0} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: `${e.my_progress_percent ?? 0}%` }} />
        </div>
      </div>
      <Link href={`/thi-thu/${e.id}`} className={s.detail}>Xem chi tiết</Link>
    </article>
  );
}
