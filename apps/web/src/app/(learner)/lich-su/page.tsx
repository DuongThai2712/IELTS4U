'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { showActionError } from '@/components/GlobalToasts';
import { Modal } from '@/components/Modal';
import { StateInner } from '@/components/state/StateScreen';
import { Toast } from '@/components/Toast';
import { api, ApiError } from '@/lib/api';
import { fmtBand } from '@/lib/attempt';
import { splitTitle, type Skill } from '@/lib/exams';
import { DateRangePicker, vnDate, type Range } from './DateRangePicker';
import s from './page.module.css';

/* eslint-disable @next/next/no-img-element */
interface Row {
  attempt_id: string;
  exam: { id: string; title: string; cover_url: string | null } | null;
  mode: 'PRACTICE' | 'SIMULATION' | 'FULL_TEST';
  skills: Skill[];
  skill: Skill | null;
  time_limit_minutes: number | null;
  status: 'GRADING' | 'GRADED' | 'AI_FAILED';
  submitted_at: string;
  band_overall: number | null;
}
interface Resp { data: Row[]; meta: { page: number; total: number; total_pages: number; summary: { total: number; avg_band: number | null; best_band: number | null } } }

const FILTERS: [Skill | 'ALL', string][] = [['ALL', 'Tất cả'], ['LISTENING', 'Listening'], ['READING', 'Reading'], ['WRITING', 'Writing'], ['SPEAKING', 'Speaking']];
const BADGE: [Skill, string][] = [['LISTENING', 'L'], ['READING', 'R'], ['WRITING', 'W'], ['SPEAKING', 'S']];
const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', ...o });
const day = (iso: string) => fmt(iso, { day: '2-digit', month: '2-digit', year: 'numeric' });
const time = (iso: string) => fmt(iso, { hour: '2-digit', minute: '2-digit', hour12: false });

/** SCR33 · Lịch sử bài thi (Figma 2014:390; trống: ST06 2066:820; xóa: MD09 2014:535 + toast 2014:543; lọc thời gian: DD08). */
export default function HistoryPage() {
  const router = useRouter();
  const [skill, setSkill] = useState<Skill | 'ALL'>('ALL');
  const [range, setRange] = useState<Range>({ from: null, to: null });
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [res, setRes] = useState<Resp | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [picker, setPicker] = useState(false);
  const [del, setDel] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(false);

  // Tìm theo tên đề: chờ người dùng ngừng gõ 300 ms.
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  const load = useCallback(async () => {
    const p = new URLSearchParams({ page: String(page) });
    if (skill !== 'ALL') p.set('skill', skill);
    if (query) p.set('q', query);
    if (range.from) p.set('from', range.from);
    if (range.to) p.set('to', range.to);
    try {
      setRes(await api<Resp>(`/me/attempts?${p}`));
      setState('ok');
    } catch {
      setState('error');
    }
  }, [page, skill, query, range]);

  useEffect(() => {
    void load();
  }, [load]);

  const retry = async (r: Row) => {
    if (!r.exam) return;
    const body = { exam_id: r.exam.id, mode: r.mode, ...(r.skill ? { skill: r.skill } : {}), ...(r.mode === 'PRACTICE' ? { time_limit_minutes: r.time_limit_minutes } : {}) };
    try {
      const a = await api<{ attempt_id: string }>('/attempts', { method: 'POST', body });
      router.push(`/lam-bai/${a.attempt_id}/`);
    } catch (e) {
      const id = e instanceof ApiError && e.code === 'ATTEMPT_IN_PROGRESS' ? (e.body.details?.attempt_id as string | undefined) : undefined;
      if (id) router.push(`/lam-bai/${id}/`);
      else showActionError();
    }
  };

  const remove = async () => {
    if (!del) return;
    setBusy(true);
    try {
      await api(`/me/attempts/${encodeURIComponent(del.attempt_id)}`, { method: 'DELETE' });
      setDel(null);
      setToast(true);
      setTimeout(() => setToast(false), 3000);
      if (res && res.data.length === 1 && page > 1) setPage(page - 1);
      else void load();
    } catch {
      showActionError();
    } finally {
      setBusy(false);
    }
  };

  const sum = res?.meta.summary;
  const timeLabel = range.from ? `${vnDate(range.from).slice(0, 5)} – ${vnDate(range.to ?? range.from).slice(0, 5)}` : 'Tất cả';
  const empty = state === 'ok' && res && !res.data.length;

  return (
    <div className={s.page}>
      <h1 className={s.title}>LỊCH SỬ BÀI THI</h1>
      <p className={s.sub}>Xem lại các bài thi bạn đã thực hiện và theo dõi kết quả của mình</p>

      <div className={s.kpis}>
        <div className={s.kpi}><img src="/figma/m1/h-book.svg" alt="" width={50} height={50} /><div><span>Tổng bài đã làm</span><b>{sum?.total ?? 0}</b></div></div>
        <div className={s.kpi}><img src="/figma/m1/h-scale.svg" alt="" width={50} height={50} /><div><span>Điểm trung bình</span><b>{sum?.avg_band != null ? fmtBand(sum.avg_band) : '--'}</b></div></div>
        <div className={s.kpi}><img src="/figma/m1/h-trophy.svg" alt="" width={50} height={50} /><div><span>Điểm cao nhất</span><b>{sum?.best_band != null ? fmtBand(sum.best_band) : '--'}</b></div></div>
      </div>

      <div className={s.chips} role="group" aria-label="Lọc theo kỹ năng">
        {FILTERS.map(([k, l]) => (
          <button key={k} type="button" className={`${s.chip} ${skill === k ? s.chipOn : ''}`} aria-pressed={skill === k} onClick={() => { setSkill(k); setPage(1); }}>{l}</button>
        ))}
      </div>

      <div className={s.tools}>
        <div className={s.timeWrap}>
          <button type="button" className={s.time} data-dd08-anchor onClick={() => setPicker((v) => !v)} aria-expanded={picker}>
            <img src="/figma/m1/h-cal.svg" alt="" width={24} height={24} />
            <span>Thời gian: {timeLabel}</span>
            <i aria-hidden="true">&gt;</i>
          </button>
          {picker && <DateRangePicker value={range} onClose={() => setPicker(false)} onApply={(r) => { setRange(r); setPage(1); setPicker(false); }} />}
        </div>
        <label className={s.search}>
          <img src="/figma/m1/h-search.svg" alt="" width={16} height={16} />
          <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Tìm tên đề thi..." maxLength={100} aria-label="Tìm tên đề thi" />
        </label>
      </div>

      {state === 'loading' && <StateInner kind="loading" />}
      {state === 'error' && <StateInner kind="error" />}
      {empty && (
        <section className={s.empty}>
          <img src="/figma/m1/h-empty.svg" alt="" width={80} height={80} />
          <h2>{sum?.total ? 'Không có bài thi phù hợp' : 'Bạn chưa làm bài thi nào'}</h2>
          <p>{sum?.total ? 'Thử đổi bộ lọc hoặc từ khóa tìm kiếm.' : 'Chọn một đề trong Thi thử để bắt đầu luyện tập.'}</p>
          <Link href="/thi-thu/" className={s.cta}>Làm bài thi thử ngay →</Link>
        </section>
      )}

      {state === 'ok' && res && res.data.length > 0 && (
        <>
          <ul className={s.list}>
            {res.data.map((r) => {
              const [book, test] = splitTitle(r.exam?.title ?? '');
              return (
                <li key={r.attempt_id} className={s.row}>
                  <div className={s.exam}>
                    {r.exam?.cover_url ? <img src={r.exam.cover_url} alt="" className={s.cover} /> : <span className={s.cover} />}
                    <div><b>{book}</b><b>{test}</b></div>
                  </div>
                  <div className={s.badges} aria-label={`Kỹ năng: ${r.skills.join(', ')}`}>
                    {BADGE.map(([k, l]) => (r.skills.includes(k) ? <span key={k} className={`${s.badge} ${s['b' + l]}`}>{l}</span> : <span key={k} className={s.badgeEmpty} />))}
                  </div>
                  <div className={s.when}><span>{day(r.submitted_at)}</span><span>{time(r.submitted_at)}</span></div>
                  <div className={s.band}><b>{r.status === 'GRADING' ? '…' : fmtBand(r.band_overall)}</b><span>(Overall)</span></div>
                  <Link href={`/lich-su/ket-qua/${r.attempt_id}/`} className={s.view}>Xem kết quả</Link>
                  <button type="button" className={s.again} onClick={() => void retry(r)}>Làm lại</button>
                  <button type="button" className={s.trash} onClick={() => setDel(r)} aria-label="Xóa bài làm">
                    <img src="/figma/m1/h-trash.svg" alt="" width={22} height={22} />
                    <span className={s.tip} role="tooltip">Xóa bài làm</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {res.meta.total_pages > 1 && (
            <nav className={s.pager} aria-label="Phân trang">
              <button type="button" onClick={() => setPage(page - 1)} disabled={page <= 1} aria-label="Trang trước">&lt;</button>
              {Array.from({ length: res.meta.total_pages }, (_, i) => i + 1)
                .filter((n) => n === 1 || n === res.meta.total_pages || Math.abs(n - page) <= 2)
                .map((n) => (
                  <button key={n} type="button" className={n === page ? s.pageOn : ''} aria-current={n === page ? 'page' : undefined} onClick={() => setPage(n)}>{n}</button>
                ))}
              <button type="button" onClick={() => setPage(page + 1)} disabled={page >= res.meta.total_pages} aria-label="Trang sau">&gt;</button>
            </nav>
          )}
        </>
      )}

      <Modal open={!!del} onClose={() => setDel(null)} label="Xóa bài làm này?" busy={busy}>
        {del && (
          <div className={s.md09}>
            <h2>Xóa bài làm này?</h2>
            <p>
              {splitTitle(del.exam?.title ?? '').filter(Boolean).join(' – ')} · {day(del.submitted_at)} · Band {fmtBand(del.band_overall)} sẽ bị xóa khỏi Lịch sử và Dashboard tiến độ. Bản ghi âm, ảnh viết tay và bài viết bị xóa vĩnh viễn sau 30 ngày.
            </p>
            <div>
              <button type="button" className={s.mdCancel} onClick={() => setDel(null)} disabled={busy}>Hủy</button>
              <button type="button" className={s.mdDelete} onClick={() => void remove()} disabled={busy} aria-busy={busy}>Xóa bài làm</button>
            </div>
          </div>
        )}
      </Modal>
      {toast && <Toast style={{ position: 'fixed', left: '50%', bottom: 43, transform: 'translateX(-50%)' }}>{'✓\u00a0\u00a0Đã xóa bài làm khỏi lịch sử'}</Toast>}
    </div>
  );
}
