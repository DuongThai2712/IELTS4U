'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { showActionError } from '@/components/GlobalToasts';
import { ContentTabs } from '@/components/m2/ContentTabs';
import f from '@/components/m2/Filters.module.css';
import { Pager } from '@/components/m2/Pager';
import { PostEditor } from '@/components/m2/PostEditor';
import { StateInner } from '@/components/state/StateScreen';
import { Toast } from '@/components/Toast';
import { api, ApiError } from '@/lib/api';
import { CATEGORY_LABEL, POST_STATUS_LABEL, vnDay, vnTime, type PostCard, type PostCategory, type PostStatus } from '@/lib/content';
import s from './page.module.css';

/* eslint-disable @next/next/no-img-element */
type Row = PostCard & { status: PostStatus; comments_locked: boolean; updated_at: string };
interface Resp { data: Row[]; meta: { page: number; total: number; total_pages: number; counts: Record<'all' | 'DRAFT' | 'SCHEDULED' | 'PUBLISHED', number>; authors: { id: string; name: string }[] } }
const TABS: ['' | 'DRAFT' | 'SCHEDULED' | 'PUBLISHED', string, 'all' | 'DRAFT' | 'SCHEDULED' | 'PUBLISHED'][] = [['', 'Tất cả', 'all'], ['DRAFT', 'Nháp', 'DRAFT'], ['SCHEDULED', 'Đã lên lịch', 'SCHEDULED'], ['PUBLISHED', 'Đã đăng', 'PUBLISHED']];

/** Nội dung · Bài đăng (364:6249): thông báo, mẹo học, tin tức do Moderator/Admin soạn; lên lịch, ghim, khóa bình luận, gỡ. */
export default function AdminPostsPage() {
  const [tab, setTab] = useState<'' | 'DRAFT' | 'SCHEDULED' | 'PUBLISHED'>('');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'' | PostCategory>('');
  const [author, setAuthor] = useState('');
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(9);
  const [res, setRes] = useState<Resp | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [menu, setMenu] = useState<string | null>(null);
  const [editor, setEditor] = useState<{ id: string | null } | null>(null);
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
    if (tab) p.set('status', tab);
    if (query) p.set('q', query);
    if (category) p.set('category', category);
    if (author) p.set('author_id', author);
    try {
      setRes(await api<Resp>(`/mod/posts?${p}`));
      setState('ok');
    } catch {
      setState('error');
    }
  }, [page, size, sort, tab, query, category, author]);
  useEffect(() => {
    void load();
  }, [load]);

  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(''), 3000);
  };

  const act = async (r: Row, path: string, method: string, msg: string) => {
    setMenu(null);
    try {
      await api(`/mod/posts/${r.id}${path}`, { method, body: path === '/lock-comments' && r.comments_locked ? { unlock: true } : undefined });
      flash(msg);
      void load();
    } catch (e) {
      if (e instanceof ApiError) flash(e.message);
      else showActionError();
    }
  };

  const reset = () => {
    setTab(''); setQ(''); setCategory(''); setAuthor(''); setSort('newest'); setPage(1);
  };

  const c = res?.meta.counts;
  const when = (r: Row) => (r.status === 'DRAFT' || !r.publish_at ? 'Chưa đăng' : `${vnDay(r.publish_at)} ${vnTime(r.publish_at)}`);

  return (
    <div className={s.body}>
      <div className={s.crumb}><span>Nội dung</span><span>/</span><span>Bài đăng</span></div>
      <div className={s.titleRow}>
        <h1 className={s.title}>Nội dung · Bài đăng</h1>
        <p className={s.desc}>Soạn, lên lịch và ghim thông báo, mẹo học, tin tức cho người học.</p>
      </div>
      <div className={s.tabsRow}>
        <ContentTabs />
        <button type="button" className={s.compose} onClick={() => setEditor({ id: null })}>
          <img src="/figma/m2/p-plus.svg" alt="" width={20} height={20} />Soạn bài đăng
        </button>
      </div>

      <div className={s.stats} role="tablist" aria-label="Trạng thái bài đăng">
        {TABS.map(([k, l, ck]) => (
          <button key={ck} type="button" role="tab" aria-selected={tab === k} className={tab === k ? s.statOn : s.stat} onClick={() => { setTab(k); setPage(1); }}>
            <span>{l}</span><b>{c?.[ck] ?? 0}</b>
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
          <span>Loại bài đăng</span>
          <span className={f.select}>
            <select value={category} onChange={(e) => { setCategory(e.target.value as PostCategory | ''); setPage(1); }}>
              <option value="">Tất cả loại</option>
              {(Object.keys(CATEGORY_LABEL) as PostCategory[]).map((k) => <option key={k} value={k}>{CATEGORY_LABEL[k]}</option>)}
            </select>
            <img src="/figma/m2/c-chev.svg" alt="" width={14} height={14} />
          </span>
        </label>
        <label className={f.selCol}>
          <span>Tác giả</span>
          <span className={f.select}>
            <select value={author} onChange={(e) => { setAuthor(e.target.value); setPage(1); }}>
              <option value="">Tất cả tác giả</option>
              {res?.meta.authors.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
            <img src="/figma/m2/c-chev.svg" alt="" width={14} height={14} />
          </span>
        </label>
        <label className={f.selCol}>
          <span>Sắp xếp</span>
          <span className={f.select}>
            <select value={sort} onChange={(e) => { setSort(e.target.value as 'newest' | 'oldest'); setPage(1); }}>
              <option value="newest">Mới cập nhật trước</option>
              <option value="oldest">Cũ cập nhật trước</option>
            </select>
            <img src="/figma/m2/c-chev.svg" alt="" width={14} height={14} />
          </span>
        </label>
        <span className={f.gap} />
        <button type="button" className={f.reset} onClick={reset}><img src="/figma/m2/c-reset.svg" alt="" width={16} height={16} />Đặt lại</button>
      </div>

      <section className={s.table}>
        <h2>Bài đăng ({res?.meta.total ?? 0})</h2>
        <div className={s.thead}><span className={s.hTitle}>Tiêu đề</span><span className={s.hType}>Loại</span><span className={s.hAuthor}>Tác giả</span><span className={s.hTime}>Thời gian</span><span>Trạng thái</span></div>
        {state === 'loading' && <StateInner kind="loading" />}
        {state === 'error' && <StateInner kind="error" />}
        {state === 'ok' && res && !res.data.length && <p className={s.empty}>Chưa có bài đăng phù hợp.</p>}
        {state === 'ok' && res?.data.map((r) => (
          <div key={r.id} className={s.row}>
            <b className={s.rTitle} title={r.title}>{r.title}</b>
            <i className={`${s.cat} ${s['c' + r.category]}`}>{CATEGORY_LABEL[r.category]}</i>
            <span className={s.rAuthor}>{r.author?.name ?? '—'}</span>
            <span className={s.rTime}>{when(r)}</span>
            <span className={`${s.st} ${s['s' + r.status]}`}>{POST_STATUS_LABEL[r.status]}</span>
            {r.category !== 'DISCUSSION' && r.status !== 'REMOVED' && <button type="button" className={s.edit} onClick={() => setEditor({ id: r.id })}>Sửa</button>}
            <div className={s.moreWrap} ref={menu === r.id ? menuRef : undefined}>
              <button type="button" className={s.more} aria-label={`Thao tác với ${r.title}`} aria-haspopup="menu" aria-expanded={menu === r.id} onClick={() => setMenu(menu === r.id ? null : r.id)}>
                <img src="/figma/m2/l-dots.svg" alt="" width={23} height={22} />
              </button>
              {menu === r.id && (
                <div className={s.menu} role="menu">
                  {r.status === 'PUBLISHED' && <Link role="menuitem" href={`/dien-dan/${r.id}/`}>Xem trên diễn đàn</Link>}
                  {r.status !== 'REMOVED' && <button role="menuitem" type="button" onClick={() => void act(r, r.pinned ? '/unpin' : '/pin', 'POST', r.pinned ? '✓  Đã bỏ ghim' : '✓  Đã ghim bài đăng')}>{r.pinned ? 'Bỏ ghim' : 'Ghim lên đầu'}</button>}
                  {r.status !== 'REMOVED' && <button role="menuitem" type="button" onClick={() => void act(r, '/lock-comments', 'POST', r.comments_locked ? '✓  Đã mở bình luận' : '✓  Đã khóa bình luận')}>{r.comments_locked ? 'Mở bình luận' : 'Khóa bình luận'}</button>}
                  {r.status !== 'REMOVED' && <button role="menuitem" type="button" className={s.danger} onClick={() => void act(r, '', 'DELETE', '✓  Đã gỡ bài đăng')}>Gỡ bài đăng</button>}
                </div>
              )}
            </div>
          </div>
        ))}
      </section>
      <div className={s.pager}>
        <Pager page={page} totalPages={res?.meta.total_pages || 1} onPage={setPage} size={size} sizes={[9, 18, 27]} onSize={(n) => { setSize(n); setPage(1); }} />
      </div>
      <PostEditor id={editor?.id ?? null} open={!!editor} onClose={() => setEditor(null)} onSaved={(m) => { setEditor(null); flash(m); void load(); }} />
      {toast && <Toast style={{ position: 'fixed', left: '50%', bottom: 43, transform: 'translateX(-50%)' }}>{toast}</Toast>}
    </div>
  );
}
