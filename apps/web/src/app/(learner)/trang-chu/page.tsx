'use client';
/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/Button';
import { CoverImage } from '@/components/CoverImage';
import { ExamCard } from '@/components/exam/ExamCard';
import { StateInner } from '@/components/state/StateScreen';
import { api } from '@/lib/api';
import { fmtBand } from '@/lib/attempt';
import { compact, durationText, type CourseCard } from '@/lib/content';
import type { ExamSummary } from '@/lib/exams';
import hero from '../thi-thu/page.module.css';
import kpi from '../lich-su/page.module.css';
import dash from '../tai-khoan/tien-do/page.module.css';
import s from './page.module.css';

interface Home {
  name: string;
  summary: { total: number; avg_band: number | null; best_band: number | null };
  submitted_count: number;
  goal: { target_band: string; progress_percent: number | null } | null;
  recommendation: { exam_id: string; skill: string; title: string; topic: string; cover_url: string | null } | null;
  exams: ExamSummary[];
  courses: (CourseCard & { progress: { done: number; total: number; percent: number } | null; last_lesson_id: string | null })[];
}

/**
 * SCR44 · Trang chủ đã đăng nhập (2024:397). Trang đích sau đăng nhập và sau SCR06; mục "Trang chủ" của header.
 * Các khối dùng lại nguyên kiểu của màn gốc (docs/03): hero + thẻ đề như SCR21, 3 thẻ số như SCR33,
 * "Gợi ý luyện tập" + "Mục tiêu của bạn" như SCR24, thẻ khóa học như SCR35.
 */
export default function HomePage() {
  const router = useRouter();
  const [d, setD] = useState<Home | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    api<Home>('/me/home').then(setD).catch(() => setError(true));
  }, []);

  if (error) return <StateInner kind="error" />;
  if (!d) return <StateInner kind="loading" />;

  const rec = d.recommendation;
  // "Writing - Task 2" (tên gợi ý của SCR24) → "Writing Task 2" như câu mẫu của Figma.
  const focus = rec ? rec.title.replace(/^Luyện tập /, '').replace(' - ', ' ') : null;
  const line = d.submitted_count > 0
    ? `Bạn đã hoàn thành ${d.submitted_count} bài thi thử.${focus ? ` Hôm nay hãy luyện thêm ${focus} nhé!` : ''}`
    : 'Làm bài thi thử đầu tiên để biết trình độ hiện tại của bạn nhé!';

  return (
    <div className={s.page}>
      <section className={hero.hero}>
        <img src="/figma/m1/hero-exams.png" alt="" className={hero.heroImg} />
        <div className={hero.heroShade} />
        <div className={hero.heroText}>
          <h1 className={hero.heroH1}>CHÀO {d.name.toLocaleUpperCase('vi-VN')}!</h1>
          <p className={hero.heroH2}>{d.goal ? `Tiếp tục hành trình đạt band ${d.goal.target_band}` : 'Bắt đầu hành trình IELTS của bạn'}</p>
          <p className={hero.heroP}>{line}</p>
          <Button size="L" width={261} onClick={() => router.push('/thi-thu/')}>Tiếp tục luyện tập →</Button>
        </div>
      </section>

      <div className={`${kpi.kpis} ${s.kpis}`}>
        <div className={kpi.kpi}><img src="/figma/m1/h-book.svg" alt="" width={50} height={50} /><div><span>Tổng bài đã làm</span><b>{d.summary.total}</b></div></div>
        <div className={kpi.kpi}><img src="/figma/m1/h-scale.svg" alt="" width={50} height={50} /><div><span>Điểm trung bình</span><b>{d.summary.avg_band != null ? fmtBand(d.summary.avg_band) : '--'}</b></div></div>
        <div className={kpi.kpi}><img src="/figma/m1/h-trophy.svg" alt="" width={50} height={50} /><div><span>Điểm cao nhất</span><b>{d.summary.best_band != null ? fmtBand(d.summary.best_band) : '--'}</b></div></div>
      </div>

      <div className={s.row}>
        <section className={`${dash.card} ${dash.rec} ${s.rec}`}>
          <h2 className={dash.cardTitle}><img src="/figma/m5/d-target.svg" alt="" width={25} height={25} />Gợi ý luyện tập</h2>
          {rec ? (
            <div className={dash.recBody}>
              <img className={dash.cover} src={rec.cover_url ?? '/figma/m5/d-cover.jpg'} alt="" width={100} height={130} />
              <div className={dash.recText}>
                <div>
                  <p className={dash.recTitle}>{rec.title}</p>
                  <p>Chủ đề: {rec.topic}</p>
                  <p>Thực hành với đề bài mới nhất!</p>
                </div>
                <Link href={`/thi-thu/${encodeURIComponent(rec.exam_id)}/`}><Button size="S" tabIndex={-1}>Bắt đầu ngay</Button></Link>
              </div>
            </div>
          ) : <p className={dash.none}>{d.submitted_count ? 'Bạn đã làm hết các đề hiện có. Hãy quay lại khi có đề mới!' : 'Làm bài thi thử đầu tiên để nhận gợi ý luyện tập phù hợp.'}</p>}
        </section>
        <section className={`${dash.card} ${dash.goal} ${s.goal}`}>
          <h2 className={dash.cardTitle}><img src="/figma/m5/d-trophy-sm.svg" alt="" width={25} height={25} />Mục tiêu của bạn</h2>
          <div className={dash.goalBody}>
            <p className={dash.goalText}>{d.goal ? `Đạt band ${d.goal.target_band} trong kỳ thi IELTS` : 'Bạn chưa đặt mục tiêu học tập'}</p>
            <div className={dash.goalBar}>
              <span className={dash.track} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={d.goal?.progress_percent ?? 0} aria-label="Tiến độ mục tiêu">
                <i style={{ width: `${d.goal?.progress_percent ?? 0}%` }} />
              </span>
              <b>{d.goal?.progress_percent == null ? '--' : `${d.goal.progress_percent}%`}</b>
            </div>
          </div>
          <Link href="/tai-khoan/muc-tieu/" className={dash.goalBtn}>{d.goal ? 'Chỉnh sửa mục tiêu' : 'Đặt mục tiêu'}</Link>
        </section>
      </div>

      <h2 className={s.h2}>ĐỀ THI GỢI Ý CHO BẠN</h2>
      {d.exams.length ? (
        <div className={s.exams}>{d.exams.map((e) => <ExamCard key={e.id} e={e} />)}</div>
      ) : <p className={s.none}>Chưa có đề thi nào được xuất bản.</p>}

      <h2 className={s.h2}>KHÓA HỌC CỦA BẠN</h2>
      {d.courses.length ? (
        <div className={s.courses}>
          {d.courses.map((c) => (
            <article key={c.id} className={s.course}>
              <div className={s.cover}><CoverImage src={c.cover_url} /></div>
              <div className={s.text}>
                <h3>{c.title}</h3>
                <p>Đã học {c.progress?.done ?? 0}/{c.progress?.total ?? c.lesson_count} bài</p>
              </div>
              <div className={s.stats}>
                <span><img src="/figma/m2/k-play.svg" alt="" width={20} height={20} /><b>{c.lesson_count}</b> bài học</span>
                <span><img src="/figma/m2/k-clock.svg" alt="" width={20} height={20} /><b>{durationText(c.duration_minutes).split(' ')[0]}</b> {durationText(c.duration_minutes).split(' ')[1]} học</span>
                {c.rating_avg != null && <span><img src="/figma/m2/k-star.svg" alt="" width={19.02} height={18.09} /><b>{c.rating_avg}</b> ({compact(c.rating_count)} đánh giá)</span>}
              </div>
              <Link href={c.last_lesson_id ? `/khoa-hoc/${c.id}/bai/${c.last_lesson_id}/` : `/khoa-hoc/${c.id}/`} className={s.go}>Học tiếp →</Link>
            </article>
          ))}
        </div>
      ) : (
        <p className={s.none}>Bạn chưa tham gia khóa học nào. <Link href="/khoa-hoc/">Khám phá khóa học →</Link></p>
      )}
    </div>
  );
}
