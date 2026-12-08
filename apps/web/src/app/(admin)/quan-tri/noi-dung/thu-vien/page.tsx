'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { showActionError } from '@/components/GlobalToasts';
import { ContentTabs } from '@/components/m2/ContentTabs';
import f from '@/components/m2/Filters.module.css';
import { Pager } from '@/components/m2/Pager';
import { Modal } from '@/components/Modal';
import { StateInner } from '@/components/state/StateScreen';
import { Toast } from '@/components/Toast';
import { api, ApiError } from '@/lib/api';
import { TYPE_LABEL, vnDay, vnNum, type ContentRow, type ContentType } from '@/lib/content';
import s from './page.module.css';

/* eslint-disable @next/next/no-img-element */
type Row = ContentRow & { tags: { id: string; name: string }[] };
interface Resp { data: Row[]; meta: { page: number; total: number; total_pages: number } }
const SORTS: [string, string][] = [['reviewed_desc', 'Mới duyệt trước'], ['reviewed_asc', 'Cũ duyệt trước'], ['usage_desc', 'Nhiều lượt dùng']];
const STATUSES: [string, string][] = [['', 'Tất cả trạng thái'], ['VISIBLE', 'Đang hiển thị'], ['REMOVED', 'Đã ẩn']];

/** Thư viện nội dung (362:5240): nội dung đã duyệt; gỡ (ẩn) / khôi phục. */
export default function LibraryPage() {
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [type, setType] = useState<'' | ContentType>('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('reviewed_desc');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(11);
  const [res, setRes] = useState<Resp | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [menu, setMenu] = useState<string | null>(null);
  const [hide, setHide] = useState<Row | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !menuRef.current?.contains(e.target as Node)) setMenu(null);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [menu]);

  const load = useCallback(async () => {
    const p = new URLSearchParams({ page: String(page), page_size: String(size), sort });
    if (query) p.set('q', query);
    if (type) p.set('type', type);
    if (status) p.set('status', status);
    try {
      setRes(await api<Resp>(`/mod/library?${p}`));
      setState('ok');
    } catch {
      setState('error');
    }
  }, [page, size, sort, query, type, status]);
  useEffect(() => {
    void load();
  }, [load]);

  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(''), 3000);
  };

  const restore = async (r: Row) => {
    setMenu(null);
    try {
      await api(`/mod/library/${r.id}/restore`, { method: 'POST' });
      flash('✓  Đã hiển thị lại nội dung');
      void load();
    } catch (e) {
      if (e instanceof ApiError) flash(e.message);
      else showActionError();
    }
  };

  const doHide = async () => {
    if (!hide || !reason.trim()) return;
    setBusy(true);
    try {
      await api(`/mod/library/${hide.id}/remove`, { method: 'POST', body: { reason: reason.trim() } });
      setHide(null);
      flash('✓  Đã ẩn nội dung khỏi người học');
      void load();
    } catch (e) {
      if (e instanceof ApiError) flash(e.message);
      else showActionError();
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setQ('');
    setType('');
    setStatus('');
    setSort('reviewed_desc');
    setPage(1);
  };

  return (
    <div className={s.body}>
      <div className={s.crumb}><span>Nội dung</span><span>/</span><span>Thư viện nội dung</span></div>
      <div className={s.titleRow}>
        <h1 className={s.title}>Nội dung · Thư viện nội dung</h1>
        <p className={s.desc}>Xem xét nội dung do Contributor gửi lên trước khi hiển thị cho người học.</p>
      </div>
      <ContentTabs />

      <div className={`${f.filters} ${s.filters}`}>
        <label className={f.searchCol}>
          <span>Tìm kiếm</span>
          <span className={f.searchBox}>
            <img src="/figma/m2/c-search.svg" alt="" width={21} height={21} />
            <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Tìm theo tiêu đề ..." maxLength={100} />
          </span>
        </label>
        <label className={f.selCol}>
          <span>Loại nội dung</span>
          <span className={f.select}>
            <select value={type} onChange={(e) => { setType(e.target.value as ContentType | ''); setPage(1); }}>
              <option value="">Tất cả loại</option>
              {(Object.keys(TYPE_LABEL) as ContentType[]).map((k) => <option key={k} value={k}>{TYPE_LABEL[k]}</option>)}
            </select>
            <img src="/figma/m2/c-chev.svg" alt="" width={14} height={14} />
          </span>
        </label>
        <label className={f.selCol}>
          <span>Trạng thái</span>
          <span className={f.select}>
            <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
              {STATUSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
            <img src="/figma/m2/c-chev.svg" alt="" width={14} height={14} />
          </span>
        </label>
        <label className={f.selCol}>
          <span>Sắp xếp</span>
          <span className={f.select}>
            <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}>
              {SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
            <img src="/figma/m2/c-chev.svg" alt="" width={14} height={14} />
          </span>
        </label>
        <span className={f.gap} />
        <button type="button" className={f.reset} onClick={reset}><img src="/figma/m2/c-reset.svg" alt="" width={16} height={16} />Đặt lại</button>
      </div>

      <section className={s.table}>
        <h2>Nội dung ({vnNum(res?.meta.total ?? 0)})</h2>
        <div className={s.thead}>
          <span className={s.cTitle}>Nội dung</span><span className={s.cAuthor}>Người đóng góp</span><span className={s.cDate}>Ngày duyệt</span><span className={s.cUse}>Lượt dùng</span><span>Trạng thái</span>
        </div>
        {state === 'loading' && <StateInner kind="loading" />}
        {state === 'error' && <StateInner kind="error" />}
        {state === 'ok' && res && !res.data.length && <p className={s.empty}>Chưa có nội dung phù hợp.</p>}
        {state === 'ok' && res?.data.map((r) => {
          const removed = r.status === 'REMOVED';
          return (
            <div key={r.id} className={s.row}>
              <span className={s.cTitle}>
                <i className={`${s.tag} ${s['t' + r.type]}`}>{TYPE_LABEL[r.type]}</i>
                <b title={r.title}>{r.title}</b>
              </span>
              <span className={s.cAuthor}>{r.author?.name ?? '—'}</span>
              <span className={s.cDate}>{vnDay(r.reviewed_at)}</span>
              <span className={s.cUse}>{vnNum(r.usage_count)}</span>
              <span className={removed ? s.hidden : r.display_status === 'SCHEDULED' ? s.scheduled : s.visible}>
                {removed ? 'Đã ẩn' : r.display_status === 'SCHEDULED' ? 'Đã lên lịch' : 'Đang hiển thị'}
              </span>
              <Link href={`/quan-tri/noi-dung/xem/${r.id}/`} className={s.view}>Xem</Link>
              <div className={s.moreWrap} ref={menu === r.id ? menuRef : undefined}>
                <button type="button" className={s.more} aria-label={`Thao tác với ${r.title}`} aria-haspopup="menu" aria-expanded={menu === r.id} onClick={() => setMenu(menu === r.id ? null : r.id)}>
                  <img src="/figma/m2/l-dots.svg" alt="" width={23} height={22} />
                </button>
                {menu === r.id && (
                  <div className={s.menu} role="menu">
                    {removed
                      ? <button role="menuitem" type="button" onClick={() => void restore(r)}>Hiển thị lại</button>
                      : <button role="menuitem" type="button" className={s.danger} onClick={() => { setMenu(null); setReason(''); setHide(r); }}>Ẩn khỏi người học</button>}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </section>
      <div className={s.pager}>
        <Pager page={page} totalPages={res?.meta.total_pages || 1} onPage={setPage} size={size} sizes={[11, 22, 33]} onSize={(n) => { setSize(n); setPage(1); }} />
      </div>

      <Modal open={!!hide} onClose={() => setHide(null)} label="Ẩn nội dung khỏi người học?" busy={busy}>
        {hide && (
          <div className={s.dlg}>
            <h2>Ẩn nội dung khỏi người học?</h2>
            <p>“{hide.title}” sẽ không còn hiển thị cho người học. Lịch sử làm bài vẫn được giữ; bạn có thể hiển thị lại sau.</p>
            <label>Lý do (gửi kèm nhật ký kiểm duyệt)
              <textarea value={reason} onChange={(e) => setReason(e.target.value.slice(0, 500))} placeholder="Ví dụ: đáp án câu 12 sai, chờ người đóng góp sửa" />
            </label>
            <div>
              <button type="button" className={s.cancel} onClick={() => setHide(null)} disabled={busy}>Hủy</button>
              <button type="button" className={s.confirm} onClick={() => void doHide()} disabled={busy || !reason.trim()}>Ẩn nội dung</button>
            </div>
          </div>
        )}
      </Modal>
      {toast && <Toast style={{ position: 'fixed', left: '50%', bottom: 43, transform: 'translateX(-50%)' }}>{toast}</Toast>}
    </div>
  );
}
