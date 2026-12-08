'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { showActionError } from '@/components/GlobalToasts';
import { ReportDialog, type ReportTargetInfo } from '@/components/m2/ReportDialog';
import { ProfileDialog } from '@/components/m6/Social';
import { StateInner } from '@/components/state/StateScreen';
import { Toast } from '@/components/Toast';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { CATEGORY_LABEL, initials, vnDay, vnTime, type PostCard, type PostCategory } from '@/lib/content';
import { relTime, ROLE_LABEL } from '@/lib/roles';
import { usePathSegment } from '@/lib/route';
import s from './View.module.css';

/* eslint-disable @next/next/no-img-element */
interface Detail extends PostCard {
  hashtags: string[];
  body_html: string;
  comments_locked: boolean;
  reading_minutes: number;
  author_stats: { contributions: number; target_band: string | null } | null;
  related: { id: string; title: string; category: PostCategory }[];
}
interface Cmt {
  id: string; parent_id: string | null; body: string | null; deleted: boolean; edited: boolean;
  author: { id: string; name: string; avatar_url: string | null; role: string } | null;
  like_count: number; reply_count: number; liked: boolean; created_at: string; replies?: Cmt[];
}

const roleChip = (role?: string) => (role && role !== 'USER' ? ROLE_LABEL[role as keyof typeof ROLE_LABEL] : null);
/** "Đăng hôm qua lúc 20:15" / "Đăng 3 ngày trước". */
const postedAt = (iso: string | null) => {
  if (!iso) return '';
  const r = relTime(iso);
  return r === 'Hôm qua' ? `Đăng hôm qua lúc ${vnTime(iso)}` : r.endsWith('trước') || r === 'Vừa xong' ? `Đăng ${r}` : `Đăng ${vnDay(iso)}`;
};

/** SCR42 · Diễn đàn – Chi tiết bài đăng & bình luận (2008:847); báo cáo: MD11 (2029:1736). */
export default function View() {
  const id = usePathSegment(1);
  const { me } = useAuth();
  // Module 6: "Kết bạn" mở hồ sơ người đăng (Kết bạn / Nhắn tin theo quan hệ).
  const [profileOf, setProfileOf] = useState<string | null>(null);
  const [post, setPost] = useState<Detail | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'not-found' | 'error'>('loading');
  const [sort, setSort] = useState<'newest' | 'top'>('newest');
  const [comments, setComments] = useState<Cmt[]>([]);
  const [cpage, setCpage] = useState(1);
  const [cpages, setCpages] = useState(1);
  const [total, setTotal] = useState(0);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [report, setReport] = useState<ReportTargetInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');

  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(''), 3000);
  };

  useEffect(() => {
    if (!id || id === '_') return;
    api<Detail>(`/posts/${encodeURIComponent(id)}`)
      .then((p) => { setPost(p); setState('ok'); })
      .catch((e) => setState(e instanceof ApiError && e.status === 404 ? 'not-found' : 'error'));
  }, [id]);

  const loadComments = useCallback(async (page: number, append: boolean) => {
    if (!id || id === '_') return;
    try {
      const r = await api<{ data: Cmt[]; meta: { total: number; total_pages: number } }>(`/posts/${encodeURIComponent(id)}/comments?sort=${sort}&page=${page}`);
      setComments((cur) => (append ? [...cur, ...r.data] : r.data));
      setCpage(page);
      setCpages(r.meta.total_pages);
      setTotal(r.meta.total);
    } catch {
      /* danh sách bình luận lỗi: giữ nguyên */
    }
  }, [id, sort]);
  useEffect(() => {
    void loadComments(1, false);
  }, [loadComments]);

  const likePost = async () => {
    if (!post) return;
    const on = !post.liked;
    setPost({ ...post, liked: on, like_count: post.like_count + (on ? 1 : -1) });
    try {
      await api(`/posts/${post.id}/like`, { method: on ? 'PUT' : 'DELETE' });
    } catch {
      setPost(post);
      showActionError();
    }
  };

  const patch = (cid: string, fn: (c: Cmt) => Cmt) => setComments((cur) => cur.map((c) => (c.id === cid ? fn(c) : { ...c, replies: c.replies?.map((r) => (r.id === cid ? fn(r) : r)) })));

  const likeComment = async (c: Cmt) => {
    const on = !c.liked;
    patch(c.id, (x) => ({ ...x, liked: on, like_count: x.like_count + (on ? 1 : -1) }));
    try {
      await api(`/comments/${c.id}/like`, { method: on ? 'PUT' : 'DELETE' });
    } catch {
      patch(c.id, () => c);
      showActionError();
    }
  };

  const send = async (body: string, parentId: string | null) => {
    if (!post || !body.trim()) return;
    setBusy(true);
    try {
      const c = await api<Cmt>(`/posts/${post.id}/comments`, { method: 'POST', body: { body: body.trim(), parent_id: parentId } });
      if (c.parent_id) {
        setComments((cur) => cur.map((x) => (x.id === c.parent_id ? { ...x, reply_count: x.reply_count + 1, replies: [...(x.replies ?? []), c] } : x)));
        setReplyTo(null);
        setReplyText('');
      } else {
        setComments((cur) => [{ ...c, replies: [] }, ...cur]);
        setText('');
      }
      setTotal((t) => (c.parent_id ? t : t + 1));
      setPost({ ...post, comment_count: post.comment_count + 1 });
    } catch (e) {
      flash(e instanceof ApiError ? Object.values(e.fields)[0] ?? e.message : 'Không gửi được bình luận');
    } finally {
      setBusy(false);
    }
  };

  const saveEdit = async (c: Cmt) => {
    try {
      const r = await api<Cmt>(`/comments/${c.id}`, { method: 'PATCH', body: { body: editText.trim() } });
      patch(c.id, (x) => ({ ...x, body: r.body, edited: true }));
      setEditing(null);
    } catch (e) {
      flash(e instanceof ApiError ? e.message : 'Không sửa được bình luận');
    }
  };

  const remove = async (c: Cmt) => {
    try {
      await api(`/comments/${c.id}`, { method: 'DELETE' });
      patch(c.id, (x) => ({ ...x, deleted: true, body: null, author: null }));
    } catch {
      showActionError();
    }
  };

  const moreReplies = async (c: Cmt) => {
    try {
      const r = await api<{ data: Cmt[] }>(`/comments/${c.id}/replies`);
      patch(c.id, (x) => ({ ...x, replies: r.data }));
    } catch {
      showActionError();
    }
  };

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      flash('✓  Đã sao chép liên kết bài đăng');
    } catch {
      flash(window.location.href);
    }
  };

  if (state !== 'ok' || !post) return <StateInner kind={state === 'ok' ? 'loading' : state} />;

  const canEdit = (c: Cmt) => c.author?.id === me?.id && Date.now() - new Date(c.created_at).getTime() < 15 * 60000;
  const comment = (c: Cmt, reply: boolean) => {
    if (c.deleted) {
      return (
        <div key={c.id} className={s.deleted}><span className={`${s.av} ${s.avGrey}`}>?</span><p>Bình luận đã bị xóa</p></div>
      );
    }
    const mine = c.author?.id === me?.id;
    return (
      <div key={c.id} className={s.cmt}>
        <span className={`${s.av} ${reply ? s.avSm : ''}`}>{c.author?.avatar_url ? <img src={c.author.avatar_url} alt="" /> : initials(c.author?.name)}</span>
        <div className={s.cBody}>
          <div className={s.cHead}>
            <b>{c.author?.name}</b>
            {c.author?.id === post.author?.id ? <span className={s.authorChip}>Tác giả</span> : roleChip(c.author?.role) && <span className={s.roleChip}>{roleChip(c.author?.role)}</span>}
            <time>{relTime(c.created_at)}{c.edited ? ' · đã chỉnh sửa' : ''}</time>
          </div>
          {editing === c.id ? (
            <div className={s.editBox}>
              <textarea value={editText} onChange={(e) => setEditText(e.target.value.slice(0, 2000))} aria-label="Sửa bình luận" />
              <div><button type="button" onClick={() => setEditing(null)}>Hủy</button><button type="button" className={s.small} onClick={() => void saveEdit(c)} disabled={!editText.trim()}>Lưu</button></div>
            </div>
          ) : <p className={s.cText}>{c.body}</p>}
          <div className={s.actions}>
            <button type="button" className={c.liked ? s.likedOn : undefined} onClick={() => void likeComment(c)} aria-pressed={c.liked}>♥ {c.like_count}</button>
            {!post.comments_locked && <button type="button" onClick={() => { setReplyTo(reply ? c.parent_id : c.id); setReplyText(reply && c.author ? `@${c.author.name} ` : ''); }}>Trả lời</button>}
            {mine ? (
              <span>
                {canEdit(c) && <><button type="button" onClick={() => { setEditing(c.id); setEditText(c.body ?? ''); }}>Sửa</button> · </>}
                <button type="button" onClick={() => void remove(c)}>Xóa</button>
              </span>
            ) : (
              <button type="button" onClick={() => setReport({ type: 'COMMENT', id: c.id, title: `Bình luận của ${c.author?.name ?? ''}`, meta: (c.body ?? '').slice(0, 80) })}>Báo cáo</button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className={s.page}>
      <Link href="/dien-dan/" className={s.back}>← Quay lại diễn đàn</Link>
      <div className={s.cols}>
        <div className={s.main}>
          <article className={s.post}>
            <div className={s.chips}>
              <span className={s.cat}>{CATEGORY_LABEL[post.category]}</span>
              {post.hashtags.slice(0, 3).map((t) => <Link key={t} href={`/dien-dan/?tag=${encodeURIComponent(t)}`} className={s.hash}>#{t}</Link>)}
            </div>
            <h1>{post.title}</h1>
            <div className={s.author}>
              <span className={s.av}>{post.author?.avatar_url ? <img src={post.author.avatar_url} alt="" /> : initials(post.author?.name)}</span>
              <div>
                <p><b>{post.author?.name}</b>{roleChip(post.author?.role) && <span className={s.roleChip}>{roleChip(post.author?.role)}</span>}</p>
                <span>{postedAt(post.publish_at)} · {post.reading_minutes} phút đọc</span>
              </div>
            </div>
            <div className={s.rule} />
            {post.cover_url && <img src={post.cover_url} alt="" className={s.cover} />}
            {/* body_html đã được server làm sạch (Markdown, chặn HTML thô và liên kết không an toàn). */}
            <div className={s.body} dangerouslySetInnerHTML={{ __html: post.body_html }} />
            <div className={s.bar}>
              <button type="button" className={post.liked ? s.likeOn : s.like} onClick={() => void likePost()} aria-pressed={post.liked}>♥ {post.liked ? 'Đã thích' : 'Thích'} · {post.like_count}</button>
              <a href="#binh-luan" className={s.barItem}>💬 {post.comment_count} bình luận</a>
              <button type="button" className={s.barItem} onClick={() => void share()}>↗ Chia sẻ</button>
              <span className={s.grow} />
              {post.author?.id !== me?.id && <button type="button" className={s.barItem} onClick={() => setReport({ type: 'POST', id: post.id, title: post.title, meta: `Tác giả: ${post.author?.name ?? ''} · đăng ${vnDay(post.publish_at)} ${vnTime(post.publish_at)}` })}>⚑ Báo cáo</button>}
            </div>
          </article>

          <section className={s.comments} id="binh-luan">
            <div className={s.cTop}>
              <h2>Bình luận ({post.comment_count})</h2>
              <span className={s.grow} />
              <button type="button" className={sort === 'newest' ? s.tabOn : s.tab} onClick={() => setSort('newest')}>Mới nhất</button>
              <button type="button" className={sort === 'top' ? s.tabOn : s.tab} onClick={() => setSort('top')}>Nổi bật</button>
            </div>
            {post.comments_locked ? (
              <p className={s.locked}>Bài đăng đã khóa bình luận.</p>
            ) : (
              <div className={s.write}>
                <span className={s.av}>{initials(me?.full_name)}</span>
                <div>
                  <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, 2000))} placeholder="Viết bình luận của bạn…" aria-label="Viết bình luận" />
                  <div className={s.sendRow}>
                    <span>Tối đa 2000 ký tự · Bình luận vi phạm có thể bị gỡ sau khi bị báo cáo</span>
                    <button type="button" className={s.sendBtn} onClick={() => void send(text, null)} disabled={busy || !text.trim()}>Gửi</button>
                  </div>
                </div>
              </div>
            )}
            {comments.map((c, i) => (
              <div key={c.id} className={s.thread}>
                {i > 0 && <div className={s.sep} />}
                {comment(c, false)}
                {((c.replies?.length ?? 0) > 0 || replyTo === c.id) && (
                  <div className={s.replies}>
                    {c.replies?.map((r) => comment(r, true))}
                    {c.reply_count > (c.replies?.length ?? 0) && <button type="button" className={s.moreReplies} onClick={() => void moreReplies(c)}>↳ Xem thêm {c.reply_count - (c.replies?.length ?? 0)} trả lời</button>}
                    {replyTo === c.id && (
                      <div className={s.editBox}>
                        <textarea value={replyText} onChange={(e) => setReplyText(e.target.value.slice(0, 2000))} placeholder="Viết trả lời…" aria-label="Viết trả lời" autoFocus />
                        <div><button type="button" onClick={() => setReplyTo(null)}>Hủy</button><button type="button" className={s.small} onClick={() => void send(replyText, c.id)} disabled={busy || !replyText.trim()}>Gửi</button></div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
            {!comments.length && total === 0 && <p className={s.none}>Chưa có bình luận. Hãy là người đầu tiên!</p>}
            {cpage < cpages && <button type="button" className={s.loadMore} onClick={() => void loadComments(cpage + 1, true)}>Tải thêm bình luận</button>}
          </section>
        </div>

        <aside className={s.side}>
          {post.author && (
            <section className={s.box}>
              <h2>Về tác giả</h2>
              <div className={s.aboutRow}>
                <span className={`${s.av} ${s.avLg}`}>{post.author.avatar_url ? <img src={post.author.avatar_url} alt="" /> : initials(post.author.name)}</span>
                <div>
                  <b>{post.author.name}</b>
                  <span>{post.author_stats?.contributions ?? 0} bài đóng góp</span>
                  {post.author_stats?.target_band && <span>Band mục tiêu {post.author_stats.target_band}</span>}
                </div>
              </div>
              {post.author.id !== me?.id && <button type="button" className={s.friend} onClick={() => post.author && setProfileOf(post.author.id)}>Kết bạn</button>}
            </section>
          )}
          {post.related.length > 0 && (
            <section className={s.box}>
              <h2>Bài liên quan</h2>
              {post.related.map((r) => (
                <Link key={r.id} href={`/dien-dan/${r.id}/`} className={s.rel}>
                  <span className={s.cat}>{CATEGORY_LABEL[r.category]}</span>
                  <span>{r.title}</span>
                </Link>
              ))}
            </section>
          )}
        </aside>
      </div>
      <ReportDialog target={report} onClose={() => setReport(null)} onDone={(m) => { setReport(null); flash(m); }} />
      {toast && <Toast style={{ position: 'fixed', left: '50%', bottom: 43, transform: 'translateX(-50%)' }}>{toast}</Toast>}
      <ProfileDialog userId={profileOf} onClose={() => setProfileOf(null)} />
    </div>
  );
}
