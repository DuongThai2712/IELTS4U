'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { StateInner } from '@/components/state/StateScreen';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { CATEGORY_LABEL, initials, STATUS_LABEL, type ContentRow, type PostCard, type PostCategory } from '@/lib/content';
import { relTime, ROLE_LABEL } from '@/lib/roles';
import s from './page.module.css';
import { useSearchQueryParam } from '@/lib/searchParam';

/* eslint-disable @next/next/no-img-element */
interface Resp { data: (PostCard & { hashtags: string[] })[]; meta: { page: number; total_pages: number } }
const CATS: ['' | PostCategory, string][] = [['', 'Tất cả'], ['ANNOUNCEMENT', 'Thông báo'], ['TIP', 'Mẹo học'], ['NEWS', 'Tin tức'], ['DISCUSSION', 'Thảo luận']];

/** SCR41 · Diễn đàn – Danh sách bài đăng (2008:781). */
export default function ForumPage() {
  const { me } = useAuth();
  const contributor = !!me && me.role !== 'USER';
  const [cat, setCat] = useState<'' | PostCategory>('');
  const [tag, setTag] = useState('');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  useSearchQueryParam((v) => (setQ(v), setPage(1)));
  const [page, setPage] = useState(1);
  const [res, setRes] = useState<Resp | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [tags, setTags] = useState<string[]>([]);
  const [mine, setMine] = useState<ContentRow[]>([]);

  // Bấm hashtag ở chi tiết bài đăng mở danh sách đã lọc (?tag=...).
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tag');
    if (t) setTag(t);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  const load = useCallback(async () => {
    const p = new URLSearchParams({ page: String(page), page_size: '4' });
    if (cat) p.set('category', cat);
    if (query) p.set('q', query);
    if (tag) p.set('tag', tag);
    try {
      setRes(await api<Resp>(`/posts?${p}`));
      setState('ok');
    } catch {
      setState('error');
    }
  }, [page, cat, query, tag]);
  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    api<{ data: string[] }>('/posts/tags').then((r) => setTags(r.data)).catch(() => setTags([]));
  }, []);
  useEffect(() => {
    if (!contributor) return;
    api<{ data: ContentRow[] }>('/contributions?type=POST&page_size=3').then((r) => setMine(r.data)).catch(() => setMine([]));
  }, [contributor]);

  const pages = res ? Array.from({ length: res.meta.total_pages }, (_, i) => i + 1).filter((n) => n === 1 || n === res.meta.total_pages || Math.abs(n - page) <= 1) : [];

  return (
    <div className={s.page}>
      <section className={s.hero}>
        <div className={s.heroText}>
          <h1>DIỄN ĐÀN IELTS4U</h1>
          <p>Cộng đồng học viên chia sẻ kinh nghiệm, mẹo luyện thi và thảo luận lộ trình cùng nhau.</p>
        </div>
      </section>
      <label className={s.search}>
        <img src="/figma/m2/fo-search.svg" alt="" width={15.63} height={15.63} />
        <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Tìm kiếm bài đăng ...." maxLength={100} aria-label="Tìm kiếm bài đăng" />
      </label>

      <div className={s.cats} role="group" aria-label="Loại bài đăng">
        {CATS.map(([k, l]) => (
          <button key={k || 'all'} type="button" className={cat === k ? s.catOn : s.cat} aria-pressed={cat === k} onClick={() => { setCat(k); setPage(1); }}>{l}</button>
        ))}
        {contributor && <Link href="/dong-gop/them/?type=POST" className={s.post}>+ Đăng bài</Link>}
      </div>

      <div className={s.cols}>
        <div className={s.list}>
          {tag && (
            <p className={s.tagFilter}>Đang lọc theo <b>#{tag}</b> <button type="button" onClick={() => { setTag(''); setPage(1); }}>Bỏ lọc ×</button></p>
          )}
          {state === 'loading' && <StateInner kind="loading" />}
          {state === 'error' && <StateInner kind="error" />}
          {state === 'ok' && res && !res.data.length && <p className={s.empty}>Chưa có bài đăng phù hợp.</p>}
          {state === 'ok' && res?.data.map((p) => (
            <article key={p.id} className={s.card}>
              <div className={s.tags}>
                <span className={`${s.chip} ${s['chip_' + p.category]}`}>{CATEGORY_LABEL[p.category]}</span>
                {p.pinned && <span className={s.pin}>📌 Ghim</span>}
                <span className={s.grow} />
                <time dateTime={p.publish_at ?? undefined}>{relTime(p.publish_at)}</time>
              </div>
              <Link href={`/dien-dan/${p.id}/`} className={s.title}>{p.title}</Link>
              <p className={s.excerpt}>{p.excerpt}</p>
              <div className={s.meta}>
                <span className={s.avatar}>{p.author?.avatar_url ? <img src={p.author.avatar_url} alt="" /> : initials(p.author?.name)}</span>
                <b>{p.author?.name ?? 'Thành viên'}</b>
                {p.author && p.author.role !== 'USER' && <span className={s.role}>{ROLE_LABEL[p.author.role as keyof typeof ROLE_LABEL]}</span>}
                <span className={s.grow} />
                <span className={s.stat}><span className={p.liked ? s.heartOn : s.heart}>♥</span> {p.like_count}</span>
                <span className={s.stat}>💬 {p.comment_count} bình luận</span>
              </div>
            </article>
          ))}
          {res && res.meta.total_pages > 1 && (
            <nav className={s.pager} aria-label="Phân trang">
              <button type="button" onClick={() => setPage(page - 1)} disabled={page <= 1} aria-label="Trang trước">&lt;</button>
              {pages.map((n, i) => (
                <span key={n} className={s.pg}>
                  {i > 0 && n - pages[i - 1] > 1 && <span className={s.dots}>…</span>}
                  <button type="button" className={n === page ? s.on : undefined} aria-current={n === page ? 'page' : undefined} onClick={() => setPage(n)}>{n}</button>
                </span>
              ))}
              <button type="button" onClick={() => setPage(page + 1)} disabled={page >= res.meta.total_pages} aria-label="Trang sau">&gt;</button>
            </nav>
          )}
        </div>

        <aside className={s.side}>
          {tags.length > 0 && (
            <section className={s.box}>
              <h2>Chủ đề nổi bật</h2>
              <div className={s.hash}>
                {tags.map((t) => <button key={t} type="button" className={tag === t ? s.hashOn : undefined} onClick={() => { setTag(tag === t ? '' : t); setPage(1); }}>#{t}</button>)}
              </div>
            </section>
          )}
          <section className={`${s.box} ${s.rules}`}>
            <h2>Quy tắc diễn đàn</h2>
            <p>• Tôn trọng người học khác, không spam hay quấy rối.</p>
            <p>• Không chia sẻ đề thi vi phạm bản quyền.</p>
            <p>• Bình luận được kiểm duyệt sau qua Báo cáo vi phạm.</p>
            <p>• Bài đăng của Contributor cần được duyệt trước khi hiển thị.</p>
          </section>
          {contributor && (
            <section className={s.box}>
              <h2>Bài của tôi</h2>
              {mine.length ? mine.map((c) => (
                <div key={c.id} className={s.mine}>
                  <span>{c.title}</span>
                  <i className={c.status === 'APPROVED' ? s.ok : c.status === 'REJECTED' ? s.bad : s.wait}>{STATUS_LABEL[c.display_status]}</i>
                </div>
              )) : <p className={s.none}>Bạn chưa đăng bài nào.</p>}
              <Link href="/dong-gop/?type=POST" className={s.more}>Xem trong “Đóng góp của tôi” →</Link>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
