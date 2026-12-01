'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { showActionError } from '@/components/GlobalToasts';
import { CourseDeleteDialog } from '@/components/m2/CourseDeleteDialog';
import f from '@/components/m2/Filters.module.css';
import { Pager } from '@/components/m2/Pager';
import { StateInner } from '@/components/state/StateScreen';
import { Toast } from '@/components/Toast';
import { api, ApiError } from '@/lib/api';
import { COURSE_STATUS_LABEL, SKILL_LABEL, vnDay, vnNum, type CourseCard, type CourseStatus, type SkillCode } from '@/lib/content';
import s from '@/app/(learner)/dong-gop/page.module.css';
import o from './page.module.css';

/* eslint-disable @next/next/no-img-element */
interface Resp {
  data: CourseCard[];
  meta: { page: number; total: number; total_pages: number; counts: Record<'ALL' | CourseStatus, number>; kpis: { courses: number; published: number; students: number; rating_avg: number | null } };
}
const TABS: ['ALL' | CourseStatus, string][] = [['ALL', 'Tất cả'], ['DRAFT', 'Bản nháp'], ['PENDING', 'Chờ duyệt'], ['PUBLISHED', 'Đã xuất bản'], ['ARCHIVED', 'Đã gỡ']];
const SORTS: [string, string][] = [['updated', 'Cập nhật mới nhất'], ['newest', 'Mới tạo trước'], ['students', 'Nhiều học viên'], ['rating', 'Đánh giá cao'], ['title', 'Tên A–Z']];
const PILL: Record<CourseStatus, string> = { DRAFT: 'pDraft', PENDING: 'pPending', PUBLISHED: 'pApproved', REJECTED: 'pRejected', ARCHIVED: 'pDraft' };

/** SCR45 · Quản lý khóa học (2029:1827); xóa: MD14 (2029:1804). */
export default function CoursesAdminPage() {
  const router = useRouter();
  const [tab, setTab] = useState<'ALL' | CourseStatus>('ALL');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [skill, setSkill] = useState<'' | SkillCode>('');
  const [sort, setSort] = useState('updated');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(7);
  const [res, setRes] = useState<Resp | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [del, setDel] = useState<CourseCard | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  const load = useCallback(async () => {
    const p = new URLSearchParams({ page: String(page), page_size: String(size), sort, status: tab });
    if (query) p.set('q', query);
    if (skill) p.set('skill', skill);
    try {
      setRes(await api<Resp>(`/mod/courses?${p}`));
      setState('ok');
    } catch {
      setState('error');
    }
  }, [page, size, sort, tab, query, skill]);
  useEffect(() => {
    void load();
  }, [load]);

  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(''), 3000);
  };

  const create = async () => {
    try {
      const c = await api<{ id: string }>('/mod/courses', { method: 'POST', body: { title: 'Khóa học mới', learn_points: [], skills: [] } });
      router.push(`/quan-tri/noi-dung/khoa-hoc/${c.id}/`);
    } catch {
      showActionError();
    }
  };

  const remove = async () => {
    if (!del) return;
    setBusy(true);
    try {
      if (del.status === 'PENDING') await api(`/mod/courses/${del.id}/withdraw`, { method: 'POST' });
      const r = await api<{ result: string }>(`/mod/courses/${del.id}`, { method: 'DELETE' });
      setDel(null);
      flash(r.result === 'ARCHIVED' ? '✓  Đã gỡ khóa học (có học viên nên được chuyển sang “Đã gỡ”)' : '✓  Đã xóa khóa học');
      void load();
    } catch (e) {
      flash(e instanceof ApiError ? e.message : 'Không xóa được khóa học');
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setTab('ALL'); setQ(''); setSkill(''); setSort('updated'); setPage(1);
  };
  const c = res?.meta.counts;
  const k = res?.meta.kpis;
  const edit = (x: CourseCard) => `/quan-tri/noi-dung/khoa-hoc/${x.id}/`;

  return (
    <div className={`${s.page} ${o.page}`}>
      <p className={s.crumb}>Nội dung / Khóa học</p>
      <div className={s.titleRow}>
        <div>
          <h1 className={s.title}>Quản lý khóa học</h1>
          <p className={s.sub}>Tạo, chỉnh sửa và xóa khóa học, bài giảng, video, bộ flashcard. Khóa học của Contributor cần Mod/Admin duyệt; của Mod cần Admin duyệt.</p>
        </div>
        <button type="button" className={`${s.add} ${o.add}`} onClick={() => void create()}>＋ Tạo khóa học</button>
      </div>
      <div className={o.spacer} />

      <div className={s.kpis}>
        <div className={s.kpi}><span>Tổng khóa học</span><b>{k?.courses ?? 0}</b><i>Bản nháp {c?.DRAFT ?? 0} · Chờ duyệt {c?.PENDING ?? 0}</i></div>
        <div className={s.kpi}><span>Đã xuất bản</span><b>{k?.published ?? 0}</b><i>Đã gỡ {c?.ARCHIVED ?? 0}</i></div>
        <div className={s.kpi}><span>Đánh giá trung bình</span><b>{k?.rating_avg != null ? `${String(k.rating_avg).replace('.', ',')} ★` : '--'}</b></div>
        <div className={s.kpi}><span>Học viên đang học</span><b>{vnNum(k?.students ?? 0)}</b></div>
      </div>

      <div className={s.tabs} role="tablist" aria-label="Trạng thái">
        {TABS.map(([key, l]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? s.tabOn : s.tab} onClick={() => { setTab(key); setPage(1); }}>{l} ({c?.[key] ?? 0})</button>
        ))}
      </div>

      <div className={f.filters}>
        <label className={f.searchCol}>
          <span>Tìm kiếm</span>
          <span className={f.searchBox}>
            <img src="/figma/m2/c-search.svg" alt="" width={21} height={21} />
            <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Tìm theo tên khóa học..." maxLength={100} />
          </span>
        </label>
        <label className={f.selCol}>
          <span>Kỹ năng</span>
          <span className={f.select}>
            <select value={skill} onChange={(e) => { setSkill(e.target.value as SkillCode | ''); setPage(1); }}>
              <option value="">Tất cả kỹ năng</option>
              {(Object.keys(SKILL_LABEL) as SkillCode[]).map((x) => <option key={x} value={x}>{SKILL_LABEL[x]}</option>)}
            </select>
            <img src="/figma/m2/c-chev.svg" alt="" width={14} height={14} />
          </span>
        </label>
        <label className={f.selCol}>
          <span>Sắp xếp</span>
          <span className={f.select}>
            <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}>
              {SORTS.map(([x, l]) => <option key={x} value={x}>{l}</option>)}
            </select>
            <img src="/figma/m2/c-chev.svg" alt="" width={14} height={14} />
          </span>
        </label>
        <span className={f.gap} />
        <button type="button" className={f.reset} onClick={reset}><img src="/figma/m2/c-reset.svg" alt="" width={16} height={16} />Đặt lại</button>
      </div>

      <section className={s.card}>
        <h2 className={s.cardTitle}>Danh sách khóa học</h2>
        <div className={s.table}>
          <div className={s.thead}><span className={s.cTitle}>Khóa học</span><span className={s.cStatus}>Trạng thái</span><span className={s.cDate}>Cập nhật</span><span>Học viên</span></div>
          {state === 'loading' && <StateInner kind="loading" />}
          {state === 'error' && <StateInner kind="error" />}
          {state === 'ok' && res && !res.data.length && <p className={s.empty}>Chưa có khóa học phù hợp.</p>}
          {state === 'ok' && res?.data.map((x) => (
            <div key={x.id} className={s.row}>
              <Link href={edit(x)} className={s.rTitle} title={x.title}>{x.revision_of ? `${x.title} (bản sửa)` : x.title}</Link>
              <span className={`${s.pill} ${s[PILL[x.status]]}`}>{x.status === 'REJECTED' ? 'Bị từ chối' : COURSE_STATUS_LABEL[x.status]}</span>
              {x.status !== 'REJECTED' && <span className={s.rDate}>{vnDay(x.updated_at)}</span>}
              {x.status !== 'REJECTED' && x.status !== 'PENDING' && <span className={s.rUse}>{x.status === 'PUBLISHED' || x.status === 'ARCHIVED' ? vnNum(x.enroll_count) : '–'}</span>}
              {x.status === 'REJECTED'
                ? <Link href={edit(x)} className={s.fix}>Sửa ngay</Link>
                : x.status !== 'ARCHIVED' && <Link href={edit(x)} className={s.edit}>Sửa</Link>}
              {x.status !== 'ARCHIVED' && <button type="button" className={s.del} onClick={() => setDel(x)}>Xóa</button>}
            </div>
          ))}
          {res && res.meta.total > 0 && (
            <div className={s.pager}><Pager page={page} totalPages={res.meta.total_pages} onPage={setPage} size={size} sizes={[7, 14, 21]} onSize={(n) => { setSize(n); setPage(1); }} /></div>
          )}
        </div>
      </section>
      <CourseDeleteDialog course={del} busy={busy} onClose={() => setDel(null)} onConfirm={() => void remove()} />
      {toast && <Toast style={{ position: 'fixed', left: '50%', bottom: 43, transform: 'translateX(-50%)' }}>{toast}</Toast>}
    </div>
  );
}
