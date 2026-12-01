'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { showActionError } from '@/components/GlobalToasts';
import { DeleteContentDialog } from '@/components/m2/DeleteContentDialog';
import { Pager } from '@/components/m2/Pager';
import { Modal } from '@/components/Modal';
import { StateInner } from '@/components/state/StateScreen';
import { Toast } from '@/components/Toast';
import { api, ApiError } from '@/lib/api';
import { editHref, STATUS_LABEL, TYPE_LABEL, vnDay, vnNum, type ContentRow, type ContentStatus, type ContentType } from '@/lib/content';
import f from '@/components/m2/Filters.module.css';
import s from './page.module.css';

/* eslint-disable @next/next/no-img-element */
interface Resp {
  data: ContentRow[];
  meta: {
    page: number; total: number; total_pages: number;
    counts: Record<'ALL' | ContentStatus, number>;
    approval_rate: number | null; usage_total: number;
    latest_rejection: { id: string; title: string; type: ContentType; comment: string | null; reviewer: string | null } | null;
  };
}

const TABS: ['ALL' | ContentStatus, string][] = [['ALL', 'Tất cả'], ['DRAFT', 'Bản nháp'], ['PENDING', 'Chờ duyệt'], ['APPROVED', 'Đã duyệt'], ['REJECTED', 'Từ chối']];
const SORTS: [string, string][] = [['updated_desc', 'Cập nhật mới nhất'], ['updated_asc', 'Cập nhật cũ nhất'], ['title_asc', 'Tiêu đề A–Z']];
const PILL: Record<string, string> = { DRAFT: 'pDraft', PENDING: 'pPending', APPROVED: 'pApproved', SCHEDULED: 'pApproved', REJECTED: 'pRejected', REMOVED: 'pDraft' };

/** "Đóng góp của tôi" (Contributor, Figma 384:362). Rút về nháp: MD13 (2029:1729). Xóa: SCR31 (396:1174). */
export default function ContributionsPage() {
  const router = useRouter();
  const [tab, setTab] = useState<'ALL' | ContentStatus>('ALL');
  const [type, setType] = useState<'' | ContentType>('');
  const [sort, setSort] = useState('updated_desc');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(7);
  const [res, setRes] = useState<Resp | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [withdraw, setWithdraw] = useState<ContentRow | null>(null);
  const [del, setDel] = useState<ContentRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('type') as ContentType | null;
    if (t && t in TYPE_LABEL) setType(t);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  const load = useCallback(async () => {
    const p = new URLSearchParams({ page: String(page), page_size: String(size), sort });
    if (tab !== 'ALL') p.set('status', tab);
    if (type) p.set('type', type);
    if (query) p.set('q', query);
    try {
      setRes(await api<Resp>(`/contributions?${p}`));
      setState('ok');
    } catch {
      setState('error');
    }
  }, [page, size, sort, tab, type, query]);

  useEffect(() => {
    void load();
  }, [load]);

  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(''), 3000);
  };

  const reset = () => {
    setTab('ALL');
    setType('');
    setSort('updated_desc');
    setQ('');
    setPage(1);
  };

  /** Sửa tài liệu đã duyệt = tạo (hoặc mở) bản sửa; bản đang hiển thị giữ nguyên tới khi bản sửa được duyệt. */
  const edit = async (r: ContentRow) => {
    if (r.status !== 'APPROVED' || r.type === 'COURSE') return router.push(editHref(r));
    try {
      const rev = await api<ContentRow>(`/contributions/${r.id}/revise`, { method: 'POST' });
      router.push(`/dong-gop/sua/${rev.id}/`);
    } catch {
      showActionError();
    }
  };

  const doWithdraw = async () => {
    if (!withdraw) return;
    setBusy(true);
    try {
      await api(withdraw.type === 'COURSE' && withdraw.course_id ? `/mod/courses/${withdraw.course_id}/withdraw` : `/contributions/${withdraw.id}/withdraw`, { method: 'POST' });
      setWithdraw(null);
      flash('✓  Đã rút tài liệu về Nháp');
      void load();
    } catch {
      showActionError();
    } finally {
      setBusy(false);
    }
  };

  const doDelete = async () => {
    if (!del) return;
    setBusy(true);
    try {
      if (del.type === 'COURSE' && del.course_id) {
        if (del.status === 'PENDING') await api(`/mod/courses/${del.course_id}/withdraw`, { method: 'POST' });
        await api(`/mod/courses/${del.course_id}`, { method: 'DELETE' });
      } else {
        if (del.status === 'PENDING') await api(`/contributions/${del.id}/withdraw`, { method: 'POST' });
        await api(`/contributions/${del.id}${del.status === 'APPROVED' ? '?confirm_unpublish=1' : ''}`, { method: 'DELETE' });
      }
      setDel(null);
      flash(del.status === 'APPROVED' ? '✓  Đã gỡ tài liệu' : '✓  Đã xóa tài liệu');
      if (res && res.data.length === 1 && page > 1) setPage(page - 1);
      else void load();
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) flash('Liên hệ Moderator để gỡ khóa học đã xuất bản');
      else showActionError();
    } finally {
      setBusy(false);
    }
  };

  const m = res?.meta;
  const c = m?.counts;
  const rej = m?.latest_rejection;

  return (
    <div className={s.page}>
      <p className={s.crumb}>Đóng góp của tôi</p>
      <div className={s.titleRow}>
        <div>
          <h1 className={s.title}>Đóng góp của tôi</h1>
          <p className={s.sub}>Tài liệu bạn đã tạo và kết quả duyệt. </p>
        </div>
        <Link href="/dong-gop/them/" className={s.add}>＋ Thêm tài liệu</Link>
      </div>

      <div className={s.bannerSlot}>
        {rej && (
          <div className={s.banner} role="alert">
            <img src="/figma/m2/c-alert.svg" alt="" width={19.98} height={18.15} className={s.bannerIcon} />
            <p>
              1 tài liệu mới bị từ chối: {rej.title}.{rej.comment ? ` Nhận xét của ${rej.reviewer ?? 'người duyệt'}: “${rej.comment}”` : ''}
            </p>
            <Link href={`/dong-gop/sua/${rej.id}/`} className={s.fixNow}>Sửa ngay</Link>
          </div>
        )}
      </div>

      <div className={s.kpis}>
        <div className={s.kpi}><span>Tổng tài liệu</span><b>{c?.ALL ?? 0}</b><i>Bản nháp {c?.DRAFT ?? 0} · Chờ duyệt {c?.PENDING ?? 0}</i></div>
        <div className={s.kpi}><span>Đã duyệt</span><b>{c?.APPROVED ?? 0}</b><i>Từ chối {c?.REJECTED ?? 0}</i></div>
        <div className={s.kpi}><span>Tỷ lệ được duyệt</span><b>{m?.approval_rate != null ? `${m.approval_rate}%` : '--'}</b></div>
        <div className={s.kpi}><span>Lượt người học dùng</span><b>{vnNum(m?.usage_total ?? 0)}</b></div>
      </div>

      <div className={s.tabs} role="tablist" aria-label="Trạng thái">
        {TABS.map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? s.tabOn : s.tab} onClick={() => { setTab(k); setPage(1); }}>
            {l} ({c?.[k] ?? 0})
          </button>
        ))}
      </div>

      <div className={f.filters}>
        <label className={f.searchCol}>
          <span>Tìm kiếm</span>
          <span className={f.searchBox}>
            <img src="/figma/m2/c-search.svg" alt="" width={21} height={21} />
            <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Tìm theo tiêu đề..." maxLength={100} />
          </span>
        </label>
        <label className={f.selCol}>
          <span>Loại tài liệu</span>
          <span className={f.select}>
            <select value={type} onChange={(e) => { setType(e.target.value as ContentType | ''); setPage(1); }}>
              <option value="">Tất cả loại</option>
              {(Object.keys(TYPE_LABEL) as ContentType[]).map((k) => <option key={k} value={k}>{TYPE_LABEL[k]}</option>)}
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
        <button type="button" className={f.reset} onClick={reset}>
          <img src="/figma/m2/c-reset.svg" alt="" width={16} height={16} />Đặt lại
        </button>
      </div>

      <section className={s.card}>
        <h2 className={s.cardTitle}>Tài liệu của tôi</h2>
        <div className={s.table}>
        <div className={s.thead}>
          <span className={s.cTitle}>Tài liệu</span>
          <span className={s.cStatus}>Trạng thái</span>
          <span className={s.cDate}>Cập nhật</span>
          <span>Lượt dùng</span>
        </div>
        {state === 'loading' && <StateInner kind="loading" />}
        {state === 'error' && <StateInner kind="error" />}
        {state === 'ok' && res && !res.data.length && (
          <p className={s.empty}>{c?.ALL ? 'Không có tài liệu phù hợp với bộ lọc.' : 'Bạn chưa có tài liệu nào. Bấm “＋ Thêm tài liệu” để bắt đầu.'}</p>
        )}
        {state === 'ok' && res?.data.map((r) => (
          <div key={r.id} className={s.row}>
            <span className={s.rTitle} title={r.title}>{r.revision_of ? `${r.title} (bản sửa)` : r.title}</span>
            <span className={`${s.pill} ${s[PILL[r.display_status]]}`}>{STATUS_LABEL[r.display_status]}</span>
            {r.status !== 'REJECTED' && <span className={s.rDate}>{vnDay(r.updated_at)}</span>}
            {r.status !== 'REJECTED' && r.status !== 'PENDING' && <span className={s.rUse}>{r.status === 'APPROVED' || r.status === 'REMOVED' ? vnNum(r.usage_count) : '__'}</span>}
            {r.status === 'PENDING' && <button type="button" className={s.withdraw} onClick={() => setWithdraw(r)}>Rút về nháp</button>}
            {r.status === 'REJECTED' && <button type="button" className={s.fix} onClick={() => void edit(r)}>Sửa ngay</button>}
            {r.status !== 'REJECTED' && r.status !== 'REMOVED' && <button type="button" className={s.edit} onClick={() => void edit(r)}>Sửa </button>}
            {r.status !== 'REMOVED' && <button type="button" className={s.del} onClick={() => setDel(r)}>Xóa</button>}
          </div>
        ))}
        {res && res.meta.total > 0 && (
          <div className={s.pager}>
            <Pager page={page} totalPages={res.meta.total_pages} onPage={setPage} size={size} sizes={[7, 14, 21]} onSize={(n) => { setSize(n); setPage(1); }} />
          </div>
        )}
        </div>
      </section>

      {/* MD13 · Xác nhận rút về Nháp */}
      <Modal open={!!withdraw} onClose={() => setWithdraw(null)} label="Rút tài liệu về Nháp?" busy={busy}>
        {withdraw && (
          <div className={s.md13}>
            <h2>Rút tài liệu về Nháp?</h2>
            <p>“{withdraw.title}” sẽ rời hàng chờ duyệt và chuyển về trạng thái Nháp. Bạn có thể chỉnh sửa rồi gửi duyệt lại.</p>
            <button type="button" className={s.mdClose} onClick={() => setWithdraw(null)} disabled={busy}>Đóng</button>
            <button type="button" className={s.mdWithdraw} onClick={() => void doWithdraw()} disabled={busy} aria-busy={busy}>Rút về nháp</button>
          </div>
        )}
      </Modal>

      {/* SCR31 · Xóa tài liệu */}
      <DeleteContentDialog item={del} busy={busy} onClose={() => setDel(null)} onConfirm={() => void doDelete()} />
      {toast && <Toast style={{ position: 'fixed', left: '50%', bottom: 43, transform: 'translateX(-50%)' }}>{toast}</Toast>}
    </div>
  );
}
