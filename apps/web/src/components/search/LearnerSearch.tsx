'use client';
/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { announceSearchQuery } from '@/lib/searchParam';
import { CATEGORY_LABEL, type PostCategory } from '@/lib/content';
import s from '@/components/m5/AdminSearch.module.css';
import own from './LearnerSearch.module.css';

type Skill = 'LISTENING' | 'READING' | 'WRITING' | 'SPEAKING';
interface Res {
  EXAM: { id: string; title: string; rating_avg: number | null; skills: { skill: Skill; parts: number; questions: number }[] }[];
  COURSE: { id: string; title: string; lesson_count: number; rating_avg: number | null }[];
  POST: { id: string; title: string; category: PostCategory; comment_count: number }[];
  USER: { id: string; name: string; relation: 'NONE' | 'REQUEST_SENT' | 'REQUEST_RECEIVED' | 'FRIENDS'; streak_days: number | null }[];
}
const EN: Record<Skill, string> = { LISTENING: 'Listening', READING: 'Reading', WRITING: 'Writing', SPEAKING: 'Speaking' };
const REL: Record<Res['USER'][number]['relation'], string> = { NONE: 'Chưa là bạn', REQUEST_SENT: 'Đã gửi lời mời', REQUEST_RECEIVED: 'Đã nhận được lời mời', FRIENDS: 'Bạn bè' };
const star = (r: number | null) => (r ? `${r.toLocaleString('vi-VN')} ★` : null);

/** Dòng phụ của đề: 1 kỹ năng → "Writing · 2 tasks"; đề đủ 4 kỹ năng → "Full test · 4 kỹ năng" (đơn vị như thẻ SCR21). */
function examSub(e: Res['EXAM'][number]) {
  const unit = (k: Res['EXAM'][number]['skills'][number]) =>
    k.skill === 'WRITING' ? `${k.parts} tasks` : k.skill === 'SPEAKING' ? `${k.parts} parts` : `${k.questions} questions`;
  const main = e.skills.length === 1 ? `${EN[e.skills[0].skill]} · ${unit(e.skills[0])}` : e.skills.length === 4 ? 'Full test · 4 kỹ năng' : e.skills.map((k) => EN[k.skill]).join(', ');
  return [main, star(e.rating_avg)].filter(Boolean).join(' · ');
}

/** DD11 · Tìm kiếm chung (2040:437): xổ dưới icon kính lúp, canh phải, 4 nhóm; "Xem thêm ›" mở màn tìm của module với từ khóa. */
export function LearnerSearch({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState<Res | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle');
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => input.current?.focus(), []);
  useEffect(() => {
    const h = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.parentElement?.contains(e.target as Node)) onClose();
    };
    document.addEventListener('mousedown', h);
    document.addEventListener('keydown', h);
    return () => {
      document.removeEventListener('mousedown', h);
      document.removeEventListener('keydown', h);
    };
  }, [onClose]);
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setRes(null);
      setState('idle');
      return;
    }
    setState('loading');
    let off = false;
    const t = setTimeout(() => {
      api<Res>(`/search?q=${encodeURIComponent(term)}`).then((r) => !off && (setRes(r), setState('ok'))).catch(() => !off && setState('error'));
    }, 400);
    return () => {
      off = true;
      clearTimeout(t);
    };
  }, [q]);

  const enc = encodeURIComponent(q.trim());
  const empty = res && !res.EXAM.length && !res.COURSE.length && !res.POST.length && !res.USER.length;
  const group = (title: string, href: string) => (
    <>
      <i className={s.rule} />
      <div className={s.group}><span>{title}</span><Link href={href} onClick={() => (onClose(), setTimeout(() => announceSearchQuery(q.trim()), 0))}>Xem thêm ›</Link></div>
    </>
  );
  return (
    <div className={`${s.panel} ${own.panel}`} ref={box} role="dialog" aria-label="Tìm kiếm">
      <label className={s.input}>
        <img src="/figma/m5/s-search.svg" alt="" width={20} height={20} />
        <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm đề thi, khóa học, bài viết, bạn bè..." maxLength={100} aria-label="Tìm đề thi, khóa học, bài viết, người dùng" />
        {q && <button type="button" onClick={() => (setQ(''), input.current?.focus())} aria-label="Xóa ô tìm kiếm">✕</button>}
      </label>
      {state === 'idle' && <p className={s.hint}>Nhập ít nhất 2 ký tự để tìm.</p>}
      {state === 'loading' && <p className={s.hint}>Đang tìm…</p>}
      {state === 'error' && <p className={s.hint}>Không tìm được. Vui lòng thử lại.</p>}
      {state === 'ok' && empty && <p className={s.hint}>Không có kết quả cho “{q.trim()}”.</p>}
      {state === 'ok' && res && !empty && (
        <>
          {res.EXAM.length > 0 && (
            <>
              {group('ĐỀ THI', `/thi-thu/?q=${enc}`)}
              {res.EXAM.map((e) => <Link key={e.id} href={`/thi-thu/${e.id}/`} className={s.item} onClick={onClose}><b>{e.title}</b><span>{examSub(e)}</span></Link>)}
            </>
          )}
          {res.COURSE.length > 0 && (
            <>
              {group('KHÓA HỌC', `/khoa-hoc/?q=${enc}`)}
              {res.COURSE.map((c) => <Link key={c.id} href={`/khoa-hoc/${c.id}/`} className={s.item} onClick={onClose}><b>{c.title}</b><span>{[`${c.lesson_count} bài học`, star(c.rating_avg)].filter(Boolean).join(' · ')}</span></Link>)}
            </>
          )}
          {res.POST.length > 0 && (
            <>
              {group('DIỄN ĐÀN', `/dien-dan/?q=${enc}`)}
              {res.POST.map((p) => <Link key={p.id} href={`/dien-dan/${p.id}/`} className={s.item} onClick={onClose}><b>{p.title}</b><span>{CATEGORY_LABEL[p.category]} · {p.comment_count} bình luận</span></Link>)}
            </>
          )}
          {res.USER.length > 0 && (
            <>
              {group('NGƯỜI DÙNG', `/ban-be/tim/?q=${enc}`)}
              {res.USER.map((u) => (
                <Link key={u.id} href={u.relation === 'FRIENDS' ? '/ban-be/' : `/ban-be/tim/?q=${encodeURIComponent(u.name)}`} className={s.item} onClick={onClose}>
                  <b>{u.name}</b><span>{[REL[u.relation], u.streak_days !== null ? `Streak ${u.streak_days} ngày` : null].filter(Boolean).join(' · ')}</span>
                </Link>
              ))}
            </>
          )}
        </>
      )}
    </div>
  );
}
