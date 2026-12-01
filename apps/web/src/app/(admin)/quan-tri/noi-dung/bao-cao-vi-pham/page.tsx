'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { showActionError } from '@/components/GlobalToasts';
import { ContentTabs } from '@/components/m2/ContentTabs';
import f from '@/components/m2/Filters.module.css';
import { Pager } from '@/components/m2/Pager';
import { StateInner } from '@/components/state/StateScreen';
import { Toast } from '@/components/Toast';
import { api, ApiError } from '@/lib/api';
import { REPORT_REASONS, reportReason, TARGET_LABEL, vnDay, vnTime, type ReportTarget } from '@/lib/content';
import s from './page.module.css';

/* eslint-disable @next/next/no-img-element */
type Status = 'OPEN' | 'RESOLVED' | 'DISMISSED';
interface Row { target_type: ReportTarget; target_id: string; title: string; report_count: number; main_reason: string | null; first_at: string; last_at: string; owner: { id: string; name: string } | null }
interface Resp { data: Row[]; meta: { page: number; total: number; total_pages: number; counts: Record<Status, number> } }
interface Detail { target_type: ReportTarget; target_id: string; title: string; link: string | null; owner: { id: string; name: string } | null; status: Status; report_count: number; last_at: string; by_reason: { reason_code: string; count: number }[]; details: { reason_code: string; detail: string; at: string }[] }

const TABS: [Status, string, string][] = [['OPEN', 'Chưa xử lý', 'chưa xử lý'], ['RESOLVED', 'Đã xử lý', 'đã xử lý'], ['DISMISSED', 'Đã bỏ qua', 'đã bỏ qua']];
const SORTS: [string, string][] = [['newest', 'Báo cáo mới nhất'], ['oldest', 'Báo cáo cũ nhất'], ['most', 'Nhiều báo cáo nhất']];

/** Nội dung · Báo cáo vi phạm (366:6785). Bỏ nút "Soạn bài đăng"; bộ lọc: Loại đối tượng · Lý do · Sắp xếp (quyết định 2, Phase 3). */
export default function ReportsPage() {
  const [tab, setTab] = useState<Status>('OPEN');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [target, setTarget] = useState<'' | ReportTarget>('');
  const [reason, setReason] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [res, setRes] = useState<Resp | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [sel, setSel] = useState<Row | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  const load = useCallback(async () => {
    const p = new URLSearchParams({ page: String(page), page_size: '5', status: tab, sort });
    if (query) p.set('q', query);
    if (target) p.set('target_type', target);
    if (reason) p.set('reason_code', reason);
    try {
      const r = await api<Resp>(`/mod/reports?${p}`);
      setRes(r);
      setState('ok');
      setSel((cur) => (cur && r.data.some((x) => x.target_id === cur.target_id) ? cur : r.data[0] ?? null));
    } catch {
      setState('error');
    }
  }, [page, tab, sort, query, target, reason]);
  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!sel) return setDetail(null);
    api<Detail>(`/mod/reports/${sel.target_type}/${encodeURIComponent(sel.target_id)}`).then(setDetail).catch(() => setDetail(null));
  }, [sel]);

  const resolve = async (action: 'DISMISS' | 'WARN_AUTHOR' | 'REMOVE_CONTENT') => {
    if (!sel) return;
    setBusy(true);
    try {
      await api(`/mod/reports/${sel.target_type}/${encodeURIComponent(sel.target_id)}/resolve`, { method: 'POST', body: { action } });
      setToast(action === 'DISMISS' ? '✓  Đã bỏ qua báo cáo' : action === 'WARN_AUTHOR' ? '✓  Đã ghi nhận cảnh báo người đăng' : '✓  Đã gỡ nội dung');
      setTimeout(() => setToast(''), 3000);
      setSel(null);
      void load();
    } catch (e) {
      setToast(e instanceof ApiError ? e.message : 'Đã xảy ra lỗi. Vui lòng thử lại.');
      setTimeout(() => setToast(''), 4000);
      if (!(e instanceof ApiError)) showActionError();
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setQ(''); setTarget(''); setReason(''); setSort('newest'); setPage(1);
  };
  const c = res?.meta.counts;
  const label = TABS.find(([k]) => k === tab)?.[2];
  const canRemove = detail && detail.status === 'OPEN' && ['CONTENT', 'POST', 'COMMENT'].includes(detail.target_type);

  return (
    <div className={s.body}>
      <div className={s.crumb}><span>Nội dung</span><span>/</span><span>Báo cáo vi phạm</span></div>
      <div className={s.titleRow}>
        <h1 className={s.title}>Nội dung · Báo cáo vi phạm</h1>
        <p className={s.desc}>Nội dung hoặc tin nhắn do người học báo cáo.</p>
      </div>
      <div className={s.tabsWrap}><ContentTabs /></div>

      <div className={s.stats} role="tablist" aria-label="Trạng thái báo cáo">
        {TABS.map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? s.statOn : s.stat} onClick={() => { setTab(k); setPage(1); setSel(null); }}>
            <span>{l}</span>
            <i><img src={tab === k ? '/figma/m2/v-dot-on.svg' : '/figma/m2/v-dot-off.svg'} alt="" width={35} height={35} /><b>{c?.[k] ?? 0}</b></i>
          </button>
        ))}
      </div>

      <div className={`${f.filters} ${s.filters}`}>
        <label className={f.searchCol}>
          <span>Tìm kiếm</span>
          <span className={f.searchBox}>
            <img src="/figma/m2/c-search.svg" alt="" width={21} height={21} />
            <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Tìm theo tiêu đề ..." maxLength={100} />
          </span>
        </label>
        <label className={f.selCol}>
          <span>Loại đối tượng</span>
          <span className={f.select}>
            <select value={target} onChange={(e) => { setTarget(e.target.value as ReportTarget | ''); setPage(1); }}>
              <option value="">Tất cả đối tượng</option>
              {(Object.keys(TARGET_LABEL) as ReportTarget[]).map((k) => <option key={k} value={k}>{TARGET_LABEL[k]}</option>)}
            </select>
            <img src="/figma/m2/c-chev.svg" alt="" width={14} height={14} />
          </span>
        </label>
        <label className={f.selCol}>
          <span>Lý do</span>
          <span className={f.select}>
            <select value={reason} onChange={(e) => { setReason(e.target.value); setPage(1); }}>
              <option value="">Tất cả lý do</option>
              {REPORT_REASONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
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

      <div className={s.cols}>
        <section className={s.table}>
          <h2>Báo cáo {label} ({res?.meta.total ?? 0})</h2>
          <div className={s.thead}><span className={s.h1}>Nội dung</span><span className={s.h2}>Lý do</span><span className={s.h3}>Số báo cáo</span><span className={s.h4}>Báo cáo đầu</span><span>Người đăng</span></div>
          {state === 'loading' && <StateInner kind="loading" />}
          {state === 'error' && <StateInner kind="error" />}
          {state === 'ok' && res && !res.data.length && <p className={s.empty}>Không có báo cáo {label}.</p>}
          {state === 'ok' && res?.data.map((r) => {
            const on = sel?.target_id === r.target_id && sel.target_type === r.target_type;
            return (
              <div key={`${r.target_type}:${r.target_id}`} className={s.row}>
                <b className={s.rTitle}>{r.title}</b>
                <span className={s.rReason}>{reportReason(r.main_reason)}</span>
                <span className={s.rCount}>{r.report_count}</span>
                <span className={s.rFirst}>{vnDay(r.first_at)} {vnTime(r.first_at)}</span>
                <span className={s.rOwner}>{r.owner?.name ?? '—'}</span>
                <button type="button" className={on ? s.viewing : s.handle} onClick={() => setSel(r)} aria-pressed={on}>{on ? 'Đang xem' : tab === 'OPEN' ? 'Xử lý' : 'Xem'}</button>
              </div>
            );
          })}
          {res && res.meta.total_pages > 1 && <div className={s.pager}><Pager page={page} totalPages={res.meta.total_pages} onPage={setPage} /></div>}
        </section>

        {detail && (
          <aside className={s.detail}>
            <h2>Chi tiết báo cáo</h2>
            <p className={s.dLabel}>{TARGET_LABEL[detail.target_type]} bị báo cáo</p>
            <b className={s.dTitle}>{detail.title}</b>
            {detail.link && <Link href={detail.link} className={s.dOpen} target="_blank">Mở nội dung &gt;</Link>}
            <p className={s.dOwner}>Người đăng: <b>{detail.owner?.name ?? '—'}</b></p>
            <p className={s.dLast}>Báo cáo gần nhất: {vnDay(detail.last_at)} {vnTime(detail.last_at)}</p>
            <p className={s.dLabel}>Lý do báo cáo ({detail.report_count})</p>
            <ul className={s.reasons}>
              {detail.by_reason.map((x, i) => (
                <li key={x.reason_code}>
                  <span>{reportReason(x.reason_code)}</span><span>{x.count} người</span>
                  {i === 0 && detail.by_reason.length > 1 && <img src="/figma/m2/v-line.svg" alt="" width={435} height={1} className={s.line} />}
                </li>
              ))}
            </ul>
            {detail.details.length > 0 && (
              <ul className={s.notes}>
                {detail.details.map((d, i) => <li key={i}>“{d.detail}” <i>— {reportReason(d.reason_code)}, {vnDay(d.at)}</i></li>)}
              </ul>
            )}
            {detail.status === 'OPEN' ? (
              <div className={s.actions}>
                {canRemove && <button type="button" className={s.remove} onClick={() => void resolve('REMOVE_CONTENT')} disabled={busy}>Gỡ nội dung</button>}
                <button type="button" className={s.warn} onClick={() => void resolve('WARN_AUTHOR')} disabled={busy}>Cảnh báo người đăng</button>
                <button type="button" className={s.dismiss} onClick={() => void resolve('DISMISS')} disabled={busy}>Bỏ qua báo cáo</button>
              </div>
            ) : (
              <p className={s.done}>Báo cáo {detail.status === 'DISMISSED' ? 'đã được bỏ qua' : 'đã được xử lý'}.</p>
            )}
          </aside>
        )}
      </div>
      {toast && <Toast style={{ position: 'fixed', left: '50%', bottom: 43, transform: 'translateX(-50%)' }}>{toast}</Toast>}
    </div>
  );
}
