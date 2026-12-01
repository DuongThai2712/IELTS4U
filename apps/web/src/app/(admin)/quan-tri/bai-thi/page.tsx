'use client';
/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useRef, useState } from 'react';
import { showActionError } from '@/components/GlobalToasts';
import f from '@/components/m2/Filters.module.css';
import { Pager } from '@/components/m2/Pager';
import a from '@/components/m5/AdminPage.module.css';
import { ScoreDialog } from '@/components/m5/ScoreDialog';
import { SandDialog } from '@/components/SandDialog';
import { Toast } from '@/components/Toast';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { dayTime, downloadXlsx, num, SKILL_VI, type Skill } from '@/lib/m5';
import s from './page.module.css';

type Status = 'GRADED' | 'GRADING' | 'AI_FAILED';
type Form = 'WEB' | 'OCR' | 'AUDIO';
export interface AttemptRow {
  id: string; code: string; user: { id: string; name: string } | null; exam: { id: string; title: string }; mode: string; skill: Skill | null;
  submitted_at: string; form: Form; status: Status; band: number | null; can_regrade: boolean; ai_skills: Skill[];
}
interface Res { data: AttemptRow[]; meta: { page: number; total: number; total_pages: number; counts: Record<'ALL' | Status, number> } }

const FORM_LABEL: Record<Form, string> = { WEB: 'Làm trên web', OCR: 'Ảnh bài viết tay (OCR)', AUDIO: 'Ghi âm' };
const STATUS: [('ALL' | Status), string][] = [['ALL', 'Tất cả'], ['GRADED', 'Đã chấm'], ['GRADING', 'Đang xử lý'], ['AI_FAILED', 'Lỗi chấm AI']];
const CHIP: Record<Status, string> = { GRADED: s.ok, GRADING: s.wait, AI_FAILED: s.bad };
const SKILLS: [string, string][] = [['ALL', 'Tất cả kĩ năng'], ['LISTENING', 'Nghe'], ['READING', 'Đọc'], ['WRITING', 'Viết'], ['SPEAKING', 'Nói'], ['FULL_TEST', 'Full test (4 kĩ năng)']];
const FORMS: [string, string][] = [['ALL', 'Tất cả'], ['WEB', FORM_LABEL.WEB], ['OCR', FORM_LABEL.OCR], ['AUDIO', FORM_LABEL.AUDIO]];
const RANGES: [string, string][] = [['7d', '7 ngày gần nhất'], ['30d', '30 ngày gần nhất'], ['90d', '90 ngày gần nhất'], ['all', 'Tất cả thời gian']];
const SIZES = [11, 20, 50];

/** Ô chọn có nhãn (kiểu Module 2: 260×44, viền #dadad7). */
function Sel({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <label className={f.selCol}>
      <span>{label}</span>
      <span className={f.select}>
        <select value={value} onChange={(e) => onChange(e.target.value)}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
        <img src="/figma/m2/c-chev.svg" alt="" width={14} height={14} />
      </span>
    </label>
  );
}

/** SCR27 · Quản lý bài thi đã nộp (335:1004). */
export default function SubmittedAttempts() {
  const { me } = useAuth();
  const isAdmin = me?.role === 'ADMIN';
  const [q, setQ] = useState('');
  const [qd, setQd] = useState('');
  const [skill, setSkill] = useState('ALL');
  const [form, setForm] = useState('ALL');
  const [range, setRange] = useState('30d');
  const [status, setStatus] = useState<'ALL' | Status>('ALL');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(11);
  const [res, setRes] = useState<Res | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [menu, setMenu] = useState<string | null>(null);
  const [score, setScore] = useState<AttemptRow | null>(null);
  const [del, setDel] = useState<AttemptRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToastRaw] = useState('');
  const setToast = (m: string) => (setToastRaw(m), setTimeout(() => setToastRaw(''), 3500));
  const [exporting, setExporting] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Liên kết "Xem các bài gặp lỗi ›" / "Bài chấm AI lỗi" mở sẵn tab Lỗi chấm AI.
  useEffect(() => {
    const st = new URLSearchParams(window.location.search).get('status');
    if (st === 'GRADED' || st === 'GRADING' || st === 'AI_FAILED') setStatus(st);
  }, []);
  useEffect(() => {
    const t = setTimeout(() => (setQd(q.trim()), setPage(1)), 350);
    return () => clearTimeout(t);
  }, [q]);
  const query = `q=${encodeURIComponent(qd)}&skill=${skill}&form=${form}&range=${range}&status=${status}`;
  const load = useCallback(() => {
    api<Res>(`/admin/attempts?${query}&page=${page}&page_size=${size}`).then((x) => (setRes(x), setState('ok'))).catch(() => setState('error'));
  }, [query, page, size]);
  useEffect(load, [load]);
  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => !menuRef.current?.contains(e.target as Node) && setMenu(null);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menu]);

  const reset = () => {
    setQ('');
    setSkill('ALL');
    setForm('ALL');
    setRange('30d');
    setStatus('ALL');
    setPage(1);
  };
  const regrade = async (r: AttemptRow) => {
    setMenu(null);
    try {
      await api(`/admin/attempts/${r.id}/regrade`, { method: 'POST' });
      setToast(`Đã đưa ${r.code} vào hàng đợi chấm lại`);
      load();
    } catch (x) {
      x instanceof ApiError && x.status === 409 ? setToast(x.message) : showActionError();
    }
  };
  const remove = async () => {
    if (!del) return;
    setBusy(true);
    try {
      await api(`/admin/attempts/${del.id}`, { method: 'DELETE' });
      setToast(`Đã xóa ${del.code}`);
      setDel(null);
      load();
    } catch {
      showActionError();
    } finally {
      setBusy(false);
    }
  };
  const exportXlsx = async () => {
    setExporting(true);
    try {
      await downloadXlsx(`/admin/attempts/export?${query}`);
    } catch {
      showActionError();
    } finally {
      setExporting(false);
    }
  };
  const counts = res?.meta.counts;

  return (
    <div className={a.body}>
      <div className={a.head}>
        <p className={a.crumb}>Bài thi/ Bài thi đã nộp</p>
        <div className={a.titleRow}>
          <div>
            <h1 className={a.title}>Bài thi đã nộp</h1>
            <p className={a.desc}>Theo dõi bài nộp của người học và trạng thái chấm.</p>
          </div>
          {isAdmin && <button type="button" className={a.export} onClick={() => void exportXlsx()} disabled={exporting}>{exporting ? 'Đang xuất…' : 'Xuất báo cáo'}</button>}
        </div>
        <div className={f.filters}>
          <label className={f.searchCol}>
            <span>Tìm kiếm</span>
            <span className={f.searchBox}>
              <img src="/figma/m2/c-search.svg" alt="" width={21} height={21} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm mã bài, người dùng ..." aria-label="Tìm mã bài, người dùng" maxLength={100} />
            </span>
          </label>
          <Sel label="Kĩ năng" value={skill} options={SKILLS} onChange={(v) => (setSkill(v), setPage(1))} />
          <Sel label="Hình thức nộp" value={form} options={FORMS} onChange={(v) => (setForm(v), setPage(1))} />
          <Sel label="Khoảng thời gian" value={range} options={RANGES} onChange={(v) => (setRange(v), setPage(1))} />
          <button type="button" className={f.reset} onClick={reset}><img src="/figma/m2/c-reset.svg" alt="" width={16} height={16} />Đặt lại</button>
        </div>
      </div>

      <div className={s.strip} role="tablist" aria-label="Trạng thái chấm">
        {STATUS.map(([k, t]) => (
          <button key={k} type="button" role="tab" aria-selected={status === k} className={status === k ? s.cellOn : s.cell} onClick={() => (setStatus(k), setPage(1))}>
            <span>{t}</span>
            <b>{counts ? num(counts[k]) : '–'}</b>
          </button>
        ))}
      </div>

      <section className={`${a.panel} ${s.table}`}>
        <h2 className={a.panelTitle}>Bài thi đã nộp ({num(res?.meta.total ?? 0)})</h2>
        <div>
        <div className={s.thead}>
          <span style={{ width: 84 }}>Mã bài</span><span style={{ width: 192 }}>Người dùng</span><span style={{ width: 109 }}>Đề thi</span><span style={{ width: 168 }}>Nộp lúc</span>
          <span style={{ width: 173 }}>Hình thức</span><span style={{ width: 151 }}>Trạng thái</span><span>Band</span>
        </div>
        {state === 'loading' && <p className={a.state}>Đang tải…</p>}
        {state === 'error' && <p className={a.state}>Không tải được danh sách. <button type="button" className={s.retry} onClick={load}>Thử lại</button></p>}
        {state === 'ok' && res && !res.data.length && <p className={a.state}>Không có bài nộp phù hợp bộ lọc.</p>}
        {state === 'ok' && res?.data.map((r) => (
          <div key={r.id} className={s.row}>
            <span className={s.code}>{r.code}</span>
            <b className={s.user} title={r.user?.name}>{r.user?.name ?? '—'}</b>
            <span className={s.exam} title={r.exam.title}><b>{r.exam.title}</b><i>{r.skill ? SKILL_VI[r.skill] : '4 KN'}</i></span>
            <span className={s.time}>{dayTime(r.submitted_at)}</span>
            <span className={s.form}>{FORM_LABEL[r.form]}</span>
            <span className={`${s.chip} ${CHIP[r.status]}`}>{STATUS.find(([k]) => k === r.status)?.[1]}</span>
            <b className={s.band}>{r.band === null ? '__' : r.band.toFixed(1)}</b>
            <a className={s.view} href={`/lich-su/ket-qua/${r.id}/`} target="_blank" rel="noopener noreferrer">Xem</a>
            <div className={s.more} ref={menu === r.id ? menuRef : undefined}>
              <button type="button" onClick={() => setMenu(menu === r.id ? null : r.id)} aria-haspopup="menu" aria-expanded={menu === r.id} aria-label={`Thao tác với ${r.code}`}>
                <img src="/figma/m2/l-dots.svg" alt="" width={23} height={22} />
              </button>
              {menu === r.id && (
                <ul className={a.menu} role="menu">
                  <li><a role="menuitem" className={s.menuLink} href={`/lich-su/ket-qua/${r.id}/`} target="_blank" rel="noopener noreferrer">Xem kết quả</a></li>
                  {r.can_regrade && <li><button type="button" role="menuitem" onClick={() => void regrade(r)}>Chấm lại AI</button></li>}
                  {r.ai_skills.length > 0 && r.status !== 'GRADING' && <li><button type="button" role="menuitem" onClick={() => (setMenu(null), setScore(r))}>Sửa điểm thủ công</button></li>}
                  {isAdmin && <li><button type="button" role="menuitem" className={a.danger} onClick={() => (setMenu(null), setDel(r))}>Xóa bài</button></li>}
                </ul>
              )}
            </div>
          </div>
        ))}
        </div>
      </section>

      {res && (
        <div className={s.pager}>
          <Pager page={page} totalPages={Math.max(1, res.meta.total_pages)} onPage={setPage} size={size} sizes={SIZES} onSize={(n) => (setSize(n), setPage(1))} />
        </div>
      )}

      <ScoreDialog attempt={score} onClose={() => setScore(null)} onDone={(msg) => (setScore(null), setToast(msg), load())} />
      <SandDialog
        open={!!del}
        onClose={() => !busy && setDel(null)}
        busy={busy}
        title="XÓA BÀI LÀM?"
        text={del ? `${del.code} của ${del.user?.name ?? 'người học'} sẽ bị xóa khỏi danh sách, lịch sử và dashboard của người học. Bản ghi âm, ảnh viết tay và bài viết bị xóa vĩnh viễn sau 30 ngày.` : ''}
        actions={[
          { label: 'Hủy', kind: 'outline', onClick: () => setDel(null) },
          { label: 'Xóa bài', kind: 'primary', loading: busy, onClick: () => void remove() },
        ]}
      />
      {toast && <Toast style={{ position: 'fixed', left: '50%', bottom: 43, transform: 'translateX(-50%)' }}>{toast}</Toast>}
    </div>
  );
}
