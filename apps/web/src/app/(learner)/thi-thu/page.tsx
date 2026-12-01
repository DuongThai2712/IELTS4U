'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/Button';
import { GuideModal } from '@/components/exam/GuideModal';
import { StateInner } from '@/components/state/StateScreen';
import { api } from '@/lib/api';
import { SKILL_ICON, SKILL_LABEL, skillCount, SORTS, SOURCES, splitTitle, STATUSES, type ExamSummary } from '@/lib/exams';
import s from './page.module.css';
import { useSearchQueryParam } from '@/lib/searchParam';

/* eslint-disable @next/next/no-img-element */
type Menu = 'source' | 'status' | 'sort' | null;
const PAGE = 24;

function Dropdown({ id, label, left, options, value, open, onToggle, onPick }: { id: Exclude<Menu, null>; label: string; left: number; options: [string, string][]; value: string; open: boolean; onToggle: (m: Menu) => void; onPick: (v: string) => void }) {
  return (
    <div className={s.dd} style={{ left }} data-dd={id}>
      <button type="button" className={s.ddBtn} aria-haspopup="menu" aria-expanded={open} onClick={() => onToggle(open ? null : id)}>
        <span>{label}</span>
        <span aria-hidden>v</span>
      </button>
      {open && (
        <div className={s.menu} role="menu" aria-label={label}>
          {options.map(([v, t]) => (
            <button key={v || 'all'} type="button" role="menuitemradio" aria-checked={v === value} onClick={() => (onPick(v), onToggle(null))}>
              {t}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** SCR21 Danh sách bài thi. */
export default function ExamsPage() {
  const [guide, setGuide] = useState(false);
  const [q, setQ] = useState('');
  const [qd, setQd] = useState('');
  useSearchQueryParam(setQ);
  const [source, setSource] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('newest');
  const [menu, setMenu] = useState<Menu>(null);
  const [rows, setRows] = useState<ExamSummary[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [error, setError] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setQd(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => {
    if (!menu) return;
    const h = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !(e.target as HTMLElement).closest(`[data-dd="${menu}"]`)) setMenu(null);
    };
    document.addEventListener('mousedown', h);
    document.addEventListener('keydown', h);
    return () => {
      document.removeEventListener('mousedown', h);
      document.removeEventListener('keydown', h);
    };
  }, [menu]);

  // Tải trang 1 khi đổi bộ lọc; trang sau tải thêm khi cuộn tới cuối.
  useEffect(() => {
    let alive = true;
    const p = new URLSearchParams({ sort, page: String(page), page_size: String(PAGE) });
    if (qd) p.set('q', qd);
    if (source) p.set('source', source);
    if (status) p.set('status', status);
    api<{ data: ExamSummary[]; meta: { total: number; total_pages: number } }>(`/exams?${p}`)
      .then((r) => {
        if (!alive) return;
        setRows((old) => (page === 1 ? r.data : [...(old ?? []), ...r.data]));
        setTotal(r.meta.total);
        setPages(r.meta.total_pages);
      })
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [qd, source, status, sort, page]);
  useEffect(() => setPage(1), [qd, source, status, sort]);
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => es[0].isIntersecting && page < pages && setPage((n) => n + 1));
    io.observe(el);
    return () => io.disconnect();
  }, [page, pages, rows]);

  if (error && !rows) return <StateInner kind="error" />;
  const filtered = !!(qd || source || status);
  const chips: [string, () => void][] = [];
  if (source) chips.push([SOURCES.find((x) => x[0] === source)![1], () => setSource('')]);
  if (status) chips.push([STATUSES.find((x) => x[0] === status)![1], () => setStatus('')]);

  return (
    <div className={s.page}>
      <section className={s.hero}>
        <img src="/figma/m1/hero-exams.png" alt="" className={s.heroImg} />
        <div className={s.heroShade} />
        <div className={s.heroText}>
          <h1 className={s.heroH1}>LUYỆN ĐỀ IETLS</h1>
          <p className={s.heroH2}>Bám sát cấu trúc đề thi thật</p>
          <p className={s.heroP}>Làm quen với dạng đề, rèn luyện kỹ năng và cải thiện điểm số của bạn.</p>
          <Button size="L" width={261} onClick={() => setGuide(true)}>Xem hướng dẫn →</Button>
        </div>
      </section>

      <div className={s.row}>
        <label className={s.search}>
          <img src="/figma/m1/ic-search.svg" alt="" width={15.6} height={15.6} />
          <input type="search" placeholder="Tìm tên đề thi..." value={q} onChange={(e) => setQ(e.target.value)} maxLength={100} aria-label="Tìm tên đề thi" />
        </label>
        <Dropdown id="source" label="Nguồn đề" left={662} options={SOURCES} value={source} open={menu === 'source'} onToggle={setMenu} onPick={setSource} />
        <Dropdown id="status" label="Trạng thái" left={920} options={STATUSES} value={status} open={menu === 'status'} onToggle={setMenu} onPick={setStatus} />
        <Dropdown id="sort" label="Sắp xếp" left={1178} options={SORTS} value={sort} open={menu === 'sort'} onToggle={setMenu} onPick={setSort} />
      </div>

      {chips.length > 0 && (
        <div className={s.chips}>
          {chips.map(([t, clear]) => (
            <span key={t} className={s.chip}>
              {t}
              <button type="button" onClick={clear} aria-label={`Bỏ lọc ${t}`}>X</button>
            </span>
          ))}
          <button type="button" className={s.clear} onClick={() => (setSource(''), setStatus(''), setQ(''))}>Xóa tất cả</button>
        </div>
      )}

      <h2 className={`${s.title} ${chips.length ? s.titleFiltered : ''}`}>DANH SÁCH BÀI THI</h2>
      {rows && rows.length === 0 ? (
        <div className={s.empty}>
          <img src="/figma/m1/ic-search-cancel.svg" alt="" width={70} height={70} />
          <h2>Không tìm thấy đề thi</h2>
          <p>Thử tìm bằng tên khác hoặc kiểm tra lại từ khóa của bạn</p>
        </div>
      ) : (
        <>
          {filtered && rows && <p className={s.found}>Tìm thấy {total} đề thi</p>}
          <div className={`${s.grid} ${filtered ? s.gridFiltered : ''}`}>
            {(rows ?? []).map((e) => {
              const [l1, l2] = splitTitle(e.title);
              return (
                <article key={e.id} className={s.card}>
                  {e.cover_url ? <img src={e.cover_url} alt="" className={s.cover} /> : <div className={s.coverBlank} />}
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
            })}
          </div>
          <div ref={sentinel} className={s.sentinel} />
        </>
      )}
      <GuideModal open={guide} onClose={() => setGuide(false)} />
    </div>
  );
}
