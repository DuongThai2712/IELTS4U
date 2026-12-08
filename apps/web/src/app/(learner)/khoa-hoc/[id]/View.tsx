'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { showActionError } from '@/components/GlobalToasts';
import { Stars } from '@/components/m2/learn/Stars';
import { StateInner } from '@/components/state/StateScreen';
import { api, ApiError } from '@/lib/api';
import { compact, durationText, initials, LEVEL_LABEL, vnNum, type CourseCard, type LessonType } from '@/lib/content';
import { usePathSegment } from '@/lib/route';
import s from './View.module.css';

/* eslint-disable @next/next/no-img-element */
interface Detail extends CourseCard {
  description_html: string; learn_points: string[]; enrolled: boolean; progress: { done: number; total: number; percent: number } | null; last_lesson_id: string | null;
  my_review: { stars: number; comment: string | null } | null;
  chapters: { id: string; title: string; lessons: { id: string; title: string; type: LessonType; completed: boolean }[] }[];
}
interface Reviews { data: { user: { id: string; name: string } | null; stars: number; comment: string | null; created_at: string }[]; meta: { total: number; total_pages: number; average: number | null; count: number; distribution: Record<string, number> } }
type Tab = 'intro' | 'content' | 'reviews';

/** SCR35 khi bấm vào một khóa: Giới thiệu (451:488) · Nội dung bài học (456:635) · Đánh giá (456:763). */
export default function View() {
  const id = usePathSegment(1);
  const router = useRouter();
  const [c, setC] = useState<Detail | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'not-found' | 'error'>('loading');
  const [tab, setTab] = useState<Tab>('intro');
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [rv, setRv] = useState<Reviews | null>(null);
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id || id === '_') return;
    api<Detail>(`/courses/${encodeURIComponent(id)}`)
      .then((d) => { setC(d); setOpen({ [d.chapters[0]?.id ?? '']: true }); setState('ok'); })
      .catch((e) => setState(e instanceof ApiError && e.status === 404 ? 'not-found' : 'error'));
  }, [id]);

  const loadReviews = useCallback(async () => {
    if (!c) return;
    try {
      setRv(await api<Reviews>(`/courses/${c.id}/reviews?sort=featured&page_size=${all ? 50 : 2}`));
    } catch {
      setRv(null);
    }
  }, [c, all]);
  useEffect(() => {
    if (tab === 'reviews') void loadReviews();
  }, [tab, loadReviews]);

  const start = async () => {
    if (!c) return;
    if (c.enrolled) {
      const first = c.last_lesson_id ?? c.chapters[0]?.lessons[0]?.id;
      if (first) router.push(`/khoa-hoc/${c.id}/bai/${first}/`);
      else setTab('content');
      return;
    }
    setBusy(true);
    try {
      const r = await api<{ first_lesson_id: string | null }>(`/courses/${c.id}/enroll`, { method: 'POST' });
      if (r.first_lesson_id) router.push(`/khoa-hoc/${c.id}/bai/${r.first_lesson_id}/`);
      else setC({ ...c, enrolled: true });
    } catch {
      showActionError();
    } finally {
      setBusy(false);
    }
  };

  if (state !== 'ok' || !c) return <StateInner kind={state === 'ok' ? 'loading' : state} />;
  const dist = rv?.meta.distribution ?? {};
  const totalRv = Object.values(dist).reduce((a, b) => a + b, 0) || 1;
  const minutes = durationText(c.duration_minutes).split(' ');

  return (
    <div className={s.page}>
      <div className={s.head}><img src="/figma/m2/k-book.svg" alt="" width={70} height={70} /><h1>KHÓA HỌC</h1></div>
      <Link href="/khoa-hoc/" className={s.back}>← Quay lại khóa học</Link>

      <div className={s.hero}>
        <div className={s.cover}>{c.cover_url && <img src={c.cover_url} alt="" />}</div>
        <div className={s.info}>
          <h2>{c.title}</h2>
          <div className={s.row1}>
            {c.rating_avg != null && <span className={s.rating}><em>{c.rating_avg}</em><Stars value={c.rating_avg} /><span>({compact(c.rating_count)} đánh giá)</span></span>}
            <span className={s.people}><img src="/figma/m2/k-people.svg" alt="" width={15} height={15} />{compact(c.enroll_count)} học viên</span>
          </div>
          <div className={s.row2}>
            {c.level && <span><img src="/figma/m2/k-level.svg" alt="" width={20} height={20} />{LEVEL_LABEL[c.level]}</span>}
            <span><img src="/figma/m2/k-play.svg" alt="" width={20} height={20} /><b>{c.lesson_count}</b> bài học</span>
            <span><img src="/figma/m2/k-clock.svg" alt="" width={22} height={22} className={s.clock} /><b>{minutes[0]}</b> {minutes[1]} học</span>
          </div>
          <p className={s.short}>{c.short_description}</p>
          {c.enrolled && c.progress && <p className={s.prog}>Đã học {c.progress.done}/{c.progress.total} bài · {c.progress.percent}%</p>}
          <button type="button" className={s.explore} onClick={() => void start()} disabled={busy}>{c.enrolled ? 'Tiếp tục học →' : 'Khám phá →'}</button>
        </div>
      </div>

      <div className={s.tabs} role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'intro'} className={tab === 'intro' ? s.tabOn : s.tab} style={{ width: 160 }} onClick={() => setTab('intro')}><img src="/figma/m2/k-tab-book.svg" alt="" width={20} height={15} />Giới thiệu</button>
        <button type="button" role="tab" aria-selected={tab === 'content'} className={tab === 'content' ? s.tabOn : s.tab} style={{ width: 255 }} onClick={() => setTab('content')}><img src="/figma/m2/k-tab-play.svg" alt="" width={20} height={20} />Nội dung bài học</button>
        <button type="button" role="tab" aria-selected={tab === 'reviews'} className={tab === 'reviews' ? s.tabOn : s.tab} style={{ width: 200 }} onClick={() => setTab('reviews')}><img src="/figma/m2/k-tab-star.svg" alt="" width={18.07} height={17.19} />Đánh giá</button>
      </div>

      {tab === 'intro' && (
        <>
          <section className={s.box}>
            <h3><i />Giới thiệu khóa học</h3>
            {c.description_html ? <div className={s.desc} dangerouslySetInnerHTML={{ __html: c.description_html }} /> : <p className={s.desc}>{c.short_description}</p>}
          </section>
          {c.learn_points.length > 0 && (
            <section className={s.box}>
              <h3><i />Bạn sẽ học được gì?</h3>
              {c.learn_points.map((p, i) => <p key={i} className={s.point}><img src="/figma/m2/k-check.svg" alt="" width={16.5} height={14.5} />{p}</p>)}
            </section>
          )}
        </>
      )}

      {tab === 'content' && (
        <div className={s.chapters}>
          {c.chapters.map((ch, i) => {
            const isOpen = open[ch.id] ?? false;
            return (
              <section key={ch.id} className={s.chapter}>
                <button type="button" className={s.chHead} onClick={() => setOpen((o) => ({ ...o, [ch.id]: !isOpen }))} aria-expanded={isOpen}>
                  <i>&gt;</i><span>Chương {i + 1}: {ch.title}</span><em>{isOpen ? '^' : '˅'}</em>
                </button>
                {isOpen && ch.lessons.map((l, j) => (
                  c.enrolled
                    ? <Link key={l.id} href={`/khoa-hoc/${c.id}/bai/${l.id}/`} className={s.lesson}><img src={l.completed ? '/figma/m2/k-done.svg' : '/figma/m2/k-play-circle.svg'} alt="" width={16} height={16} />Bài {j + 1}: {l.title}</Link>
                    : <span key={l.id} className={s.lesson}><img src="/figma/m2/k-play-circle.svg" alt="" width={16} height={16} />Bài {j + 1}: {l.title}</span>
                ))}
              </section>
            );
          })}
          {!c.enrolled && <p className={s.note}>Bấm “Khám phá →” để đăng ký và bắt đầu học.</p>}
        </div>
      )}

      {tab === 'reviews' && (
        <section className={s.reviews}>
          <div className={s.rvHead}><h3><i />Đánh giá nổi bật</h3>{(rv?.meta.total ?? 0) > 2 && <button type="button" onClick={() => setAll((a) => !a)}>{all ? 'Thu gọn ←' : 'Xem tất cả →'}</button>}</div>
          <div className={s.summary}>
            <div className={s.avg}><b>{rv?.meta.average ?? '–'}</b><span>/5</span><Stars value={rv?.meta.average ?? 0} size={13} /></div>
            <div className={s.dist}>
              {[5, 4, 3, 2, 1].map((n) => {
                const pct = Math.round(((dist[n] ?? 0) / totalRv) * 100);
                return <p key={n}><span>{n} sao</span><i><em style={{ width: `${pct}%` }} /></i><span>{pct}%</span></p>;
              })}
            </div>
          </div>
          {rv?.data.map((r, i) => (
            <div key={i} className={s.rv}>
              <span className={s.av}>{initials(r.user?.name)}</span>
              <div><b>{r.user?.name ?? 'Học viên'}</b><Stars value={r.stars} size={11} /><p>{r.comment || 'Không có nhận xét.'}</p></div>
            </div>
          ))}
          {rv && !rv.data.length && <p className={s.note}>Chưa có đánh giá. {c.enrolled ? 'Hãy là người đầu tiên!' : ''}</p>}
          {c.enrolled && <Link href={`/khoa-hoc/${c.id}/danh-gia/`} className={s.write}>{c.my_review ? 'Sửa bài đánh giá' : 'Viết bài đánh giá'}</Link>}
          {rv && <p className={s.count}>{vnNum(rv.meta.count)} lượt đánh giá</p>}
        </section>
      )}
    </div>
  );
}
