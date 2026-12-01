'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ContentTabs } from '@/components/m2/ContentTabs';
import { Pager } from '@/components/m2/Pager';
import { StateInner } from '@/components/state/StateScreen';
import { api } from '@/lib/api';
import { TYPE_LABEL, vnDay, type ContentRow, type ContentType } from '@/lib/content';
import s from './page.module.css';

/* eslint-disable @next/next/no-img-element */
interface Resp {
  data: ContentRow[];
  meta: { page: number; total: number; total_pages: number; counts_by_type: Record<'all' | ContentType, number>; contributors: { id: string; name: string }[] };
}

const CARDS: ['' | ContentType, string][] = [['', 'Tất cả'], ['EXAM', 'Đề thi'], ['QUESTION', 'Câu hỏi'], ['SAMPLE_ANSWER', 'Bài mẫu'], ['POST', 'Bài đăng']];
/** "Dữ liệu mẫu": chọn thông tin hiển thị trên mỗi thẻ (cùng cách hiểu với SCR12, vòng 20). Nhớ theo trình duyệt. */
type Field = 'author' | 'date' | 'status';
const FIELDS: [Field, string][] = [['author', 'Người đóng góp'], ['date', 'Ngày gửi'], ['status', 'Trạng thái']];
const KEY = 'ielts4u.mod.queue.fields';

/** SCR-14 · Hàng chờ duyệt (145:312; rỗng 145:506). */
export default function QueuePage() {
  const [type, setType] = useState<'' | ContentType>('');
  const [author, setAuthor] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(4);
  const [res, setRes] = useState<Resp | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [dates, setDates] = useState(false);
  const [panel, setPanel] = useState(false);
  const [fields, setFields] = useState<Record<Field, boolean>>({ author: true, date: true, status: true });
  const datesRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      setFields((f) => ({ ...f, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Record<Field, boolean>>) }));
    } catch {
      /* trình duyệt chặn lưu trữ: dùng mặc định */
    }
  }, []);
  useEffect(() => {
    if (!dates && !panel) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !datesRef.current?.contains(e.target as Node) && !panelRef.current?.contains(e.target as Node)) {
        setDates(false);
        setPanel(false);
      }
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [dates, panel]);

  const load = useCallback(async () => {
    const p = new URLSearchParams({ page: String(page), page_size: String(size), sort });
    if (type) p.set('type', type);
    if (author) p.set('contributor_id', author);
    if (from) p.set('from', from);
    if (to) p.set('to', to);
    try {
      setRes(await api<Resp>(`/mod/queue?${p}`));
      setState('ok');
    } catch {
      setState('error');
    }
  }, [page, size, sort, type, author, from, to]);
  useEffect(() => {
    void load();
  }, [load]);

  const toggle = (f: Field) => {
    const next = { ...fields, [f]: !fields[f] };
    setFields(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* bỏ qua */
    }
  };

  const c = res?.meta.counts_by_type;
  const dateLabel = from || to ? `${from ? vnDay(`${from}T12:00:00+07:00`).slice(0, 5) : '…'} – ${to ? vnDay(`${to}T12:00:00+07:00`).slice(0, 5) : '…'}` : 'Khoảng ngày gửi';

  return (
    <div className={s.body}>
      <div className={s.crumb}><span>Nội dung</span><span>/</span><span>Hàng chờ duyệt</span></div>
      <div className={s.titleRow}>
        <h1 className={s.title}>Nội dung · Hàng chờ duyệt</h1>
        <p className={s.desc}>Xem xét nội dung do Contributor gửi lên trước khi hiển thị cho người học.</p>
      </div>
      <ContentTabs />

      <div className={s.stats}>
        {CARDS.map(([k, l]) => (
          <button key={k || 'all'} type="button" className={type === k ? s.statOn : s.stat} aria-pressed={type === k} onClick={() => { setType(k); setPage(1); }}>
            <span>{l}</span>
            <strong>{(k ? c?.[k] : c?.all) ?? 0}</strong>
          </button>
        ))}
      </div>

      <div className={s.filters}>
        <label className={`${s.select} ${s.wAuthor}`}>
          <span>{res?.meta.contributors.find((u) => u.id === author)?.name ?? 'Người đóng góp'}</span>
          <select value={author} onChange={(e) => { setAuthor(e.target.value); setPage(1); }} aria-label="Người đóng góp">
            <option value="">Người đóng góp</option>
            {res?.meta.contributors.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
          <img src="/figma/admin/chevron-down.svg" alt="" width={14} height={14} />
        </label>
        <div className={s.dateWrap} ref={datesRef}>
          <button type="button" className={`${s.select} ${s.wDate}`} aria-expanded={dates} onClick={() => setDates(!dates)}>
            <span>{dateLabel}</span>
            <img src="/figma/admin/chevron-down.svg" alt="" width={14} height={14} />
          </button>
          {dates && (
            <div className={s.pop} role="dialog" aria-label="Khoảng ngày gửi">
              <label>Từ ngày<input type="date" value={from} max={to || undefined} onChange={(e) => { setFrom(e.target.value); setPage(1); }} /></label>
              <label>Đến ngày<input type="date" value={to} min={from || undefined} onChange={(e) => { setTo(e.target.value); setPage(1); }} /></label>
              <button type="button" className={s.popClear} onClick={() => { setFrom(''); setTo(''); setPage(1); }}>Xóa lọc ngày</button>
            </div>
          )}
        </div>
        <label className={`${s.select} ${s.wSort}`}>
          <span>{sort === 'newest' ? 'Mới tạo trước' : 'Cũ tạo trước'}</span>
          <select value={sort} onChange={(e) => { setSort(e.target.value as 'newest' | 'oldest'); setPage(1); }} aria-label="Sắp xếp">
            <option value="newest">Mới tạo trước</option>
            <option value="oldest">Cũ tạo trước</option>
          </select>
          <img src="/figma/admin/chevron-down.svg" alt="" width={14} height={14} />
        </label>
        <span className={s.spacer} />
        <div className={s.sampleWrap} ref={panelRef}>
          <button type="button" className={s.sample} aria-haspopup="dialog" aria-expanded={panel} onClick={() => setPanel(!panel)}>
            <img src="/figma/admin/sliders.svg" alt="" width={16} height={16} />
            Dữ liệu mẫu
          </button>
          {panel && (
            <div className={s.panel} role="dialog" aria-label="Dữ liệu mẫu">
              <p className={s.panelSec}>HIỂN THỊ TRÊN THẺ</p>
              {FIELDS.map(([k, l]) => (
                <label key={k} className={s.check}><input type="checkbox" checked={fields[k]} onChange={() => toggle(k)} />{l}</label>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className={s.list}>
        {state === 'loading' && <StateInner kind="loading" />}
        {state === 'error' && <StateInner kind="error" />}
        {state === 'ok' && res && !res.data.length && <p className={s.empty}>Không còn nội dung nào chờ duyệt</p>}
        {state === 'ok' && res?.data.map((r) => (
          <article key={r.id} className={s.item}>
            <span className={`${s.badge} ${s['b' + r.type]}`}>{TYPE_LABEL[r.type]}</span>
            <div className={s.info}>
              <h2>{r.revision_of ? `${r.title} (bản sửa)` : r.title}</h2>
              {(fields.author || fields.date) && (
                <p>{[fields.author && `Người đóng góp: ${r.author?.name ?? '—'}`, fields.date && `Gửi ${vnDay(r.submitted_at)}`].filter(Boolean).join(' · ')}</p>
              )}
            </div>
            {fields.status && <span className={s.pending}>Chờ duyệt</span>}
            <Link href={`/quan-tri/noi-dung/xem/${r.id}/`} className={s.review}>Xem xét</Link>
          </article>
        ))}
      </div>

      <div className={s.pager}>
        <Pager page={page} totalPages={res?.meta.total_pages || 1} onPage={setPage} size={size} sizes={[4, 8, 12]} onSize={(n) => { setSize(n); setPage(1); }} />
      </div>
    </div>
  );
}
