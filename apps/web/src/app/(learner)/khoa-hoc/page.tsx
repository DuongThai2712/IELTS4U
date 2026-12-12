'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { StateInner } from '@/components/state/StateScreen';
import { CoverImage } from '@/components/CoverImage';
import { api } from '@/lib/api';
import { compact, durationText, type CourseCard, type SkillCode } from '@/lib/content';
import s from './page.module.css';
import { useSearchQueryParam } from '@/lib/searchParam';

/* eslint-disable @next/next/no-img-element */
type Card = CourseCard & { enrolled: boolean; progress: { percent: number } | null };
interface Resp { data: Card[]; meta: { page: number; total_pages: number } }
const SKILLS: ['' | SkillCode, string][] = [['', 'Tất cả'], ['LISTENING', 'Listening'], ['READING', 'Reading'], ['WRITING', 'Writing'], ['SPEAKING', 'Speaking']];

/** SCR35 · Khóa học (445:361). */
export default function CoursesPage() {
  const [skill, setSkill] = useState<'' | SkillCode>('');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  useSearchQueryParam((v) => (setQ(v), setPage(1)));
  const [page, setPage] = useState(1);
  const [res, setRes] = useState<Resp | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');

  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  const load = useCallback(async () => {
    const p = new URLSearchParams({ page: String(page), page_size: '6' });
    if (skill) p.set('skill', skill);
    if (query) p.set('q', query);
    try {
      setRes(await api<Resp>(`/courses?${p}`));
      setState('ok');
    } catch {
      setState('error');
    }
  }, [page, skill, query]);
  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className={s.page}>
      <div className={s.head}>
        <img src="/figma/m2/k-book.svg" alt="" width={70} height={70} />
        <h1>KHÓA HỌC</h1>
      </div>
      <label className={s.search}>
        <img src="/figma/m2/fo-search.svg" alt="" width={15.63} height={15.63} />
        <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Tìm kiếm khóa học ...." maxLength={100} aria-label="Tìm kiếm khóa học" />
      </label>
      <div className={s.cats} role="group" aria-label="Kỹ năng">
        {SKILLS.map(([k, l]) => <button key={k || 'all'} type="button" className={skill === k ? s.catOn : s.cat} aria-pressed={skill === k} onClick={() => { setSkill(k); setPage(1); }}>{l}</button>)}
      </div>

      {state === 'loading' && <StateInner kind="loading" />}
      {state === 'error' && <StateInner kind="error" />}
      {state === 'ok' && res && !res.data.length && <p className={s.empty}>{query || skill ? 'Không có khóa học phù hợp.' : 'Chưa có khóa học nào được xuất bản.'}</p>}
      <div className={s.grid}>
        {state === 'ok' && res?.data.map((c) => (
          <article key={c.id} className={s.card}>
            <div className={s.cover}><CoverImage src={c.cover_url} /></div>
            <div className={s.text}>
              <h2>{c.title}</h2>
              <p>{c.short_description}</p>
            </div>
            <div className={s.stats}>
              <span><img src="/figma/m2/k-play.svg" alt="" width={20} height={20} /><b>{c.lesson_count}</b> bài học</span>
              <span><img src="/figma/m2/k-clock.svg" alt="" width={22} height={22} className={s.clock} /><b>{durationText(c.duration_minutes).split(' ')[0]}</b> {durationText(c.duration_minutes).split(' ')[1]} học</span>
              {c.rating_avg != null && <span><img src="/figma/m2/k-star.svg" alt="" width={19.02} height={18.09} /><b>{c.rating_avg}</b> ({compact(c.rating_count)} đánh giá)</span>}
            </div>
            {c.enrolled && c.progress && <div className={s.progress} aria-label={`Đã học ${c.progress.percent}%`}><i style={{ width: `${c.progress.percent}%` }} /><span>{c.progress.percent}%</span></div>}
            <Link href={`/khoa-hoc/${c.id}/`} className={s.explore}>{c.enrolled ? 'Tiếp tục học →' : 'Khám phá →'}</Link>
          </article>
        ))}
      </div>
      {res && res.meta.total_pages > 1 && (
        <nav className={s.pager} aria-label="Phân trang">
          {Array.from({ length: res.meta.total_pages }, (_, i) => i + 1).map((n) => <button key={n} type="button" className={n === page ? s.on : undefined} onClick={() => setPage(n)} aria-current={n === page ? 'page' : undefined}>{n}</button>)}
        </nav>
      )}
    </div>
  );
}
