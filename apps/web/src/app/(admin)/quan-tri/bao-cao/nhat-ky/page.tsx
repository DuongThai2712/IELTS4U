'use client';
/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useState } from 'react';
import fm from '@/components/admin/AdminForm.module.css';
import { showActionError } from '@/components/GlobalToasts';
import f from '@/components/m2/Filters.module.css';
import { Pager } from '@/components/m2/Pager';
import a from '@/components/m5/AdminPage.module.css';
import { ReportTabs } from '@/components/m5/Reports';
import { Modal } from '@/components/Modal';
import { api } from '@/lib/api';
import { downloadXlsx, fullDayTime } from '@/lib/m5';
import s from './page.module.css';

interface Log { id: string; at: string; actor: { id: string; name: string } | null; role: string | null; action: string; action_label: string; target: string; result: 'SUCCESS' | 'FAILURE'; ip: string | null }
interface Detail extends Log { browser: string | null; before: Record<string, unknown> | null; after: Record<string, unknown> | null; details: Record<string, unknown> }
interface Res { data: Log[]; meta: { total: number; total_pages: number }; filters: { actors: { id: string; name: string }[]; actions: { value: string; label: string }[] } }

const ROLE: Record<string, [string, string]> = { ADMIN: ['Admin', '#d99535'], MODERATOR: ['Moderator', '#a4c5f4'], CONTRIBUTOR: ['Contributor', '#f3e4c3'], USER: ['User', '#eeeeee'] };
/** Màu nhãn hành động theo Figma (336:3522): đổi vai trò xanh ngọc, duyệt tím nhạt, từ chối/gỡ hồng, còn lại be. */
const ACTION_COLOR = (k: string) => (k === 'ROLE_CHANGED' ? '#c3ecf3' : ['CONTENT_APPROVE', 'CONTENT_RESTORE', 'USER_UNLOCKED', 'IP_UNBLOCKED'].includes(k) ? '#d9dffc' : ['CONTENT_REJECT', 'CONTENT_REMOVE', 'ATTEMPT_DELETE', 'USER_LOCKED', 'IP_BLOCKED', 'REPORT_REMOVE_CONTENT', 'SESSIONS_REVOKED'].includes(k) ? '#fcd9da' : '#f3e4c3');
const RANGES: [string, string][] = [['7d', '7 ngày gần nhất'], ['30d', '30 ngày gần nhất'], ['90d', '90 ngày gần nhất'], ['all', 'Tất cả thời gian']];
const KEY_LABEL: Record<string, string> = { role: 'Vai trò', band: 'Band', criteria: 'Tiêu chí', reason: 'Lý do', note: 'Ghi chú', comment: 'Nhận xét', reason_code: 'Mã lý do', type: 'Loại', count: 'Số dòng', q: 'Từ khóa', cidr: 'Dải IP', until: 'Đến', owner: 'Chủ nội dung', filters: 'Bộ lọc', query: 'Tham số' };
const show = (v: unknown): string => (v === null || v === undefined || v === '' ? '—' : typeof v === 'object' ? (Array.isArray(v) ? v.map(show).join(', ') : Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== null && x !== undefined && x !== '').map(([k, x]) => `${KEY_LABEL[k] ?? k}: ${show(x)}`).join(' · ')) : String(v));

function Sel({ label, value, options, onChange, width }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void; width: number }) {
  return (
    <label className={f.selCol} style={{ width }}>
      <span>{label}</span>
      <span className={f.select}>
        <select value={value} onChange={(e) => onChange(e.target.value)}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
        <img src="/figma/m2/c-chev.svg" alt="" width={14} height={14} />
      </span>
    </label>
  );
}

/** Nhật ký hoạt động (336:3522) — chỉ Admin. "Chi tiết" mở hộp thoại theo khung MD2 (ý 14). */
export default function AuditLogs() {
  const [q, setQ] = useState('');
  const [qd, setQd] = useState('');
  const [range, setRange] = useState('30d');
  const [actor, setActor] = useState('');
  const [action, setAction] = useState('');
  const [result, setResult] = useState('');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(12);
  const [res, setRes] = useState<Res | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [detail, setDetail] = useState<Detail | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => (setQd(q.trim()), setPage(1)), 350);
    return () => clearTimeout(t);
  }, [q]);
  const query = `q=${encodeURIComponent(qd)}&range=${range}${actor ? `&actor_id=${actor}` : ''}${action ? `&action=${action}` : ''}${result ? `&result=${result}` : ''}`;
  const load = useCallback(() => {
    api<Res>(`/admin/audit-logs?${query}&page=${page}&page_size=${size}`).then((x) => (setRes(x), setState('ok'))).catch(() => setState('error'));
  }, [query, page, size]);
  useEffect(load, [load]);

  const open = async (id: string) => {
    try {
      setDetail(await api<Detail>(`/admin/audit-logs/${id}`));
    } catch {
      showActionError();
    }
  };
  const exportXlsx = async () => {
    setExporting(true);
    try {
      await downloadXlsx(`/admin/reports/audit-logs/export?${query}`);
    } catch {
      showActionError();
    } finally {
      setExporting(false);
    }
  };
  const set = (fn: (v: string) => void) => (v: string) => (fn(v), setPage(1));

  return (
    <div className={a.body}>
      <div className={a.head}>
        <p className={a.crumb}>Báo cáo/ Nhật ký hoạt động</p>
        <div className={a.titleRow}>
          <div>
            <h1 className={a.title}>Nhật ký hoạt động</h1>
            <p className={a.desc}>Ai đã làm gì, vào lúc nào.</p>
          </div>
          <button type="button" className={a.export} onClick={() => void exportXlsx()} disabled={exporting}>{exporting ? 'Đang xuất…' : 'Xuất báo cáo'}</button>
        </div>
        <ReportTabs />
        <div className={f.filters}>
          <label className={`${f.searchCol} ${s.search}`}>
            <span>Tìm kiếm</span>
            <span className={f.searchBox}>
              <img src="/figma/m2/c-search.svg" alt="" width={21} height={21} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo người, đối tượng...." aria-label="Tìm theo người, đối tượng" maxLength={100} />
            </span>
          </label>
          <Sel label="Khoảng thời gian" value={range} options={RANGES} onChange={set(setRange)} width={260} />
          <Sel label="Người thực hiện" value={actor} options={[['', 'Tất cả'], ...(res?.filters.actors.map((x): [string, string] => [x.id, x.name]) ?? [])]} onChange={set(setActor)} width={178} />
          <Sel label="Loại hành động" value={action} options={[['', 'Tất cả'], ...(res?.filters.actions.map((x): [string, string] => [x.value, x.label]) ?? [])]} onChange={set(setAction)} width={204} />
          <Sel label="Kết quả" value={result} options={[['', 'Tất cả'], ['SUCCESS', 'Thành công'], ['FAILURE', 'Thất bại']]} onChange={set(setResult)} width={162} />
          <button type="button" className={f.reset} onClick={() => (setQ(''), setRange('30d'), setActor(''), setAction(''), setResult(''), setPage(1))}><img src="/figma/m2/c-reset.svg" alt="" width={16} height={16} />Đặt lại</button>
        </div>
      </div>

      <section className={`${a.panel} ${s.table}`}>
        <h2 className={a.panelTitle}>Hoạt động gần đây</h2>
        <div>
          <div className={s.thead}><span style={{ width: 172 }}>Thời gian</span><span style={{ width: 192 }}>Người thực hiện</span><span style={{ width: 153 }}>Vai trò</span><span style={{ width: 286 }}>Hành động</span><span style={{ width: 197 }}>Đối tượng</span><span style={{ width: 173 }}>Kết quả</span></div>
          {state === 'loading' && <p className={a.state}>Đang tải…</p>}
          {state === 'error' && <p className={a.state}>Không tải được nhật ký.</p>}
          {state === 'ok' && res && !res.data.length && <p className={a.state}>Không có hoạt động phù hợp bộ lọc.</p>}
          {state === 'ok' && res?.data.map((l) => {
            const role = l.role ? ROLE[l.role] : null;
            return (
              <div key={l.id} className={s.row}>
                <span className={s.time}>{fullDayTime(l.at)}</span>
                <b className={s.actor} title={l.actor?.name}>{l.actor?.name ?? 'Hệ thống'}</b>
                {role ? <span className={s.role} style={{ background: role[1] }}>{role[0]}</span> : <span className={s.role}>—</span>}
                <span className={s.action} style={{ background: ACTION_COLOR(l.action) }}>{l.action_label}</span>
                <span className={s.target} title={l.target}>{l.target}</span>
                <span className={`${s.result} ${l.result === 'SUCCESS' ? s.ok : s.bad}`}>{l.result === 'SUCCESS' ? 'Thành công' : 'Thất bại'}</span>
                <button type="button" className={s.detail} onClick={() => void open(l.id)}>Chi tiết</button>
              </div>
            );
          })}
        </div>
      </section>
      {res && <div className={s.pager}><Pager page={page} totalPages={Math.max(1, res.meta.total_pages)} onPage={setPage} size={size} sizes={[12, 25, 50]} onSize={(n) => (setSize(n), setPage(1))} /></div>}

      <Modal open={!!detail} onClose={() => setDetail(null)} label="Chi tiết hoạt động">
        {detail && (
          <div className={fm.box}>
            <h2 className={fm.title}>CHI TIẾT HOẠT ĐỘNG</h2>
            <div className={fm.card}>
              <dl className={s.dl}>
                <dt>Thời gian</dt><dd>{fullDayTime(detail.at)}</dd>
                <dt>Người thực hiện</dt><dd>{detail.actor?.name ?? 'Hệ thống'}{detail.role ? ` · ${ROLE[detail.role]?.[0] ?? detail.role}` : ''}</dd>
                <dt>Hành động</dt><dd>{detail.action_label}</dd>
                <dt>Đối tượng</dt><dd>{detail.target || '—'}</dd>
                <dt>Kết quả</dt><dd>{detail.result === 'SUCCESS' ? 'Thành công' : 'Thất bại'}</dd>
                <dt>Địa chỉ IP</dt><dd>{detail.ip ?? '—'}</dd>
                <dt>Trình duyệt</dt><dd>{detail.browser ?? '—'}</dd>
                {(detail.before || detail.after) && (<><dt>Trước</dt><dd>{show(detail.before)}</dd><dt>Sau</dt><dd>{show(detail.after)}</dd></>)}
                {Object.keys(detail.details).length > 0 && (<><dt>Thông tin thêm</dt><dd>{show(detail.details)}</dd></>)}
              </dl>
            </div>
            <div className={fm.actions}><button type="button" className={fm.ok} onClick={() => setDetail(null)}>Đóng</button></div>
          </div>
        )}
      </Modal>
    </div>
  );
}
