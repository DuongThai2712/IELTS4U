'use client';
/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { reportReason, STATUS_LABEL, TARGET_LABEL, TYPE_LABEL, vnDay, type ContentStatus, type ContentType, type ReportTarget } from '@/lib/content';
import { ago } from '@/lib/m5';
import s from './AdminSearch.module.css';

interface Res {
  USER: { id: string; name: string; role: string; attempts: number; created_at: string; last_active_at: string | null }[];
  CONTENT: { id: string; title: string; type: ContentType; status: ContentStatus; author: string | null }[];
  REPORT: { target_type: ReportTarget; target_id: string; title: string | null; owner: string | null; report_count: number; open: boolean; main_reason: string | null }[];
}
const ROLE: Record<string, string> = { USER: 'User', CONTRIBUTOR: 'Contributor', MODERATOR: 'Moderator', ADMIN: 'Admin' };

/** Dòng phụ của người dùng: "Contributor · 58 bài làm · hoạt động 5 phút trước" hoặc "User · tạo 12/11/2026". */
const userSub = (u: Res['USER'][number]) => [ROLE[u.role] ?? u.role, u.attempts ? `${u.attempts} bài làm` : null, u.last_active_at ? `hoạt động ${ago(u.last_active_at).toLowerCase()}` : `tạo ${vnDay(u.created_at)}`].filter(Boolean).join(' · ');

/** DD13 · Tìm kiếm quản trị (2060:450): xổ dưới ô tìm kiếm trên header, chia 3 nhóm. */
export function AdminSearch({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState<Res | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle');
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => input.current?.focus(), []);
  useEffect(() => {
    const h = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) onClose();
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
      api<Res>(`/admin/search?q=${encodeURIComponent(term)}`).then((r) => !off && (setRes(r), setState('ok'))).catch(() => !off && setState('error'));
    }, 400);
    return () => {
      off = true;
      clearTimeout(t);
    };
  }, [q]);

  const empty = res && !res.USER.length && !res.CONTENT.length && !res.REPORT.length;
  return (
    <div className={s.panel} ref={box} role="dialog" aria-label="Tìm kiếm quản trị">
      <label className={s.input}>
        <img src="/figma/m5/s-search.svg" alt="" width={20} height={20} />
        <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm người dùng, nội dung..." maxLength={100} aria-label="Tìm người dùng, nội dung, báo cáo" />
        {q && <button type="button" onClick={() => (setQ(''), input.current?.focus())} aria-label="Xóa ô tìm kiếm">✕</button>}
      </label>
      {state === 'idle' && <p className={s.hint}>Nhập ít nhất 2 ký tự để tìm.</p>}
      {state === 'loading' && <p className={s.hint}>Đang tìm…</p>}
      {state === 'error' && <p className={s.hint}>Không tìm được. Vui lòng thử lại.</p>}
      {state === 'ok' && empty && <p className={s.hint}>Không có kết quả cho “{q.trim()}”.</p>}
      {state === 'ok' && res && !empty && (
        <>
          {res.USER.length > 0 && (
            <>
              <i className={s.rule} />
              <div className={s.group}><span>NGƯỜI DÙNG</span><Link href="/quan-tri/nguoi-dung/" onClick={onClose}>Xem tất cả ›</Link></div>
              {res.USER.map((u) => (
                <Link key={u.id} href={`/quan-tri/nguoi-dung/${u.id}/`} className={s.item} onClick={onClose}><b>{u.name}</b><span>{userSub(u)}</span></Link>
              ))}
            </>
          )}
          {res.CONTENT.length > 0 && (
            <>
              <i className={s.rule} />
              <div className={s.group}><span>NỘI DUNG</span><Link href="/quan-tri/noi-dung/thu-vien/" onClick={onClose}>Xem tất cả ›</Link></div>
              {res.CONTENT.map((c) => (
                <Link key={c.id} href={`/quan-tri/noi-dung/xem/${c.id}/`} className={s.item} onClick={onClose}>
                  <b>{c.title}</b><span>{[TYPE_LABEL[c.type], STATUS_LABEL[c.status], c.status === 'PENDING' && c.author ? `người gửi ${c.author}` : c.author].filter(Boolean).join(' · ')}</span>
                </Link>
              ))}
            </>
          )}
          {res.REPORT.length > 0 && (
            <>
              <i className={s.rule} />
              <div className={s.group}><span>BÁO CÁO VI PHẠM</span><Link href="/quan-tri/noi-dung/bao-cao-vi-pham/" onClick={onClose}>Xem tất cả ›</Link></div>
              {res.REPORT.map((r) => (
                <Link key={`${r.target_type}:${r.target_id}`} href="/quan-tri/noi-dung/bao-cao-vi-pham/" className={s.item} onClick={onClose}>
                  <b>{r.target_type === 'CONTENT' || r.target_type === 'POST' ? r.title ?? TARGET_LABEL[r.target_type] : `${TARGET_LABEL[r.target_type]} của ${r.owner ?? '—'}`}</b>
                  <span>{[`${r.report_count} báo cáo`, reportReason(r.main_reason) || null, r.open ? 'chưa xử lý' : 'đã xử lý'].filter(Boolean).join(' · ')}</span>
                </Link>
              ))}
            </>
          )}
        </>
      )}
    </div>
  );
}
