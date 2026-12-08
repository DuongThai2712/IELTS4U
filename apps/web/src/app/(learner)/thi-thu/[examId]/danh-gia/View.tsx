'use client';
import { usePathSegment } from '@/lib/route';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Button } from '@/components/Button';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import s from './page.module.css';

/* eslint-disable @next/next/no-img-element */
const STAR = 'M40 0L48.9806 27.6393H78.0423L54.5309 44.7214L63.5114 72.3607L40 55.2786L16.4886 72.3607L25.4691 44.7214L1.95774 27.6393H31.0194L40 0Z';

/** Sao của Figma (frame 142): đã chọn #F59E0B, chưa chọn #E5E7EB, viền trong #E1B16E. */
function Star({ on, n }: { on: boolean; n: number }) {
  return (
    <svg width="80" height="80" viewBox="0 0 80 80" aria-hidden>
      <defs><clipPath id={`st${n}`}><path d={STAR} /></clipPath></defs>
      <path d={STAR} fill={on ? '#F59E0B' : '#E5E7EB'} />
      <path d={STAR} fill="none" stroke="#E1B16E" strokeWidth="2" clipPath={`url(#st${n})`} />
    </svg>
  );
}

function ReviewPage() {
  const examId = usePathSegment(1);
  const from = useSearchParams().get('tu');
  const { me } = useAuth();
  const [title, setTitle] = useState('');
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    api<{ title: string }>(`/exams/${encodeURIComponent(examId)}`).then((e) => setTitle(e.title)).catch(() => undefined);
  }, [examId]);

  async function send() {
    if (!stars) return setMsg({ ok: false, text: 'Vui lòng chọn số sao.' });
    setBusy(true);
    setMsg(null);
    try {
      await api(`/exams/${encodeURIComponent(examId)}/reviews/me`, { method: 'PUT', body: { stars, ...(comment.trim() ? { comment: comment.trim() } : {}) } });
      setMsg({ ok: true, text: 'Cảm ơn bạn đã đánh giá đề thi!' });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ApiError ? e.message : 'Không gửi được đánh giá. Vui lòng thử lại.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={s.page}>
      <h1 className={s.head}><img src="/figma/m1/review-book.svg" alt="" width={70} height={70} />ĐÁNH GIÁ ĐỀ THI</h1>
      <Link href={from ? `/lich-su/ket-qua/${from}` : `/thi-thu/${examId}`} className={s.back}>← Quay lại kết quả · {title}</Link>
      <div className={s.me}>
        <img src={me?.avatar_url || '/figma/m1/review-avatar.svg'} alt="" className={s.avatar} />
        <div>
          <b>{me?.display_name || me?.full_name}</b>
          <span>Các bài đánh giá đều công khai</span>
        </div>
      </div>
      <div className={s.stars} role="radiogroup" aria-label="Số sao">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" className={s.star} role="radio" aria-checked={stars === n} aria-label={`${n} sao`} onClick={() => setStars(n)}>
            <Star on={n <= stars} n={n} />
          </button>
        ))}
      </div>
      <textarea className={s.comment} placeholder="Đề này có sát đề thật không? (không bắt buộc)" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} aria-label="Nhận xét" />
      <span className={s.count}>{comment.length}/1000</span>
      {msg && <p className={`${s.msg} ${msg.ok ? s.ok : s.err}`} role={msg.ok ? 'status' : 'alert'}>{msg.text}</p>}
      <div className={s.send}><Button size="M" width={156} onClick={send} loading={busy}>Gửi đánh giá</Button></div>
    </div>
  );
}

export default function PageView() {
  return (
    <Suspense>
      <ReviewPage />
    </Suspense>
  );
}
