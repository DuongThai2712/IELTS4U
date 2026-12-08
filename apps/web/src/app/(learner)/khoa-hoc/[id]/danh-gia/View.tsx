'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { StateInner } from '@/components/state/StateScreen';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { initials } from '@/lib/content';
import { usePathSegment } from '@/lib/route';
import s from './View.module.css';

/* eslint-disable @next/next/no-img-element */
/** SCR37 · Viết đánh giá khóa học (465:537). Chỉ học viên đã đăng ký; mỗi người một đánh giá, sửa được. */
export default function View() {
  const id = usePathSegment(1);
  const router = useRouter();
  const { me } = useAuth();
  const [state, setState] = useState<'loading' | 'ok' | 'not-found' | 'error' | 'locked'>('loading');
  const [stars, setStars] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id || id === '_') return;
    api<{ enrolled: boolean; my_review: { stars: number; comment: string | null } | null }>(`/courses/${encodeURIComponent(id)}`)
      .then((c) => {
        if (!c.enrolled) return setState('locked');
        if (c.my_review) {
          setStars(c.my_review.stars);
          setComment(c.my_review.comment ?? '');
        }
        setState('ok');
      })
      .catch((e) => setState(e instanceof ApiError && e.status === 404 ? 'not-found' : 'error'));
  }, [id]);

  const send = async () => {
    if (!stars) return setErr('Vui lòng chọn số sao');
    setBusy(true);
    setErr('');
    try {
      await api(`/courses/${id}/reviews/me`, { method: 'PUT', body: { stars, comment: comment.trim() || null } });
      router.push(`/khoa-hoc/${id}/`);
    } catch (e) {
      setErr(e instanceof ApiError ? Object.values(e.fields)[0] ?? e.message : 'Không gửi được đánh giá');
      setBusy(false);
    }
  };

  if (state === 'locked') return <div className={s.page}><Link href={`/khoa-hoc/${id}/`} className={s.back}>← Quay lại khóa học</Link><p className={s.err}>Bạn cần đăng ký khóa học để đánh giá.</p></div>;
  if (state !== 'ok') return <StateInner kind={state === 'loading' ? 'loading' : state} />;
  const shown = hover || stars;

  return (
    <div className={s.page}>
      <div className={s.head}><img src="/figma/m2/k-book.svg" alt="" width={70} height={70} /><h1>KHÓA HỌC</h1></div>
      <Link href={`/khoa-hoc/${id}/`} className={s.back}>← Quay lại khóa học</Link>
      <div className={s.who}>
        <span className={s.av}>{me?.avatar_url ? <img src={me.avatar_url} alt="" /> : initials(me?.full_name)}</span>
        <div><b>{me?.full_name}</b><span>Các bài đánh giá đều công khai</span></div>
      </div>
      <div className={s.stars} role="radiogroup" aria-label="Số sao" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={`${n} sao`} onMouseEnter={() => setHover(n)} onClick={() => setStars(n)} className={n <= shown ? s.on : undefined}>
            <img src="/figma/m2/k-star.svg" alt="" width={50} height={47.5} />
          </button>
        ))}
      </div>
      <textarea className={s.area} value={comment} onChange={(e) => setComment(e.target.value.slice(0, 2000))} placeholder="Mô tả trải nghiệm của bạn (không bắt buộc)" aria-label="Mô tả trải nghiệm" />
      <div className={s.actions}>
        {err && <span className={s.err}>{err}</span>}
        <button type="button" className={s.send} onClick={() => void send()} disabled={busy}>Gửi đánh giá</button>
      </div>
    </div>
  );
}
