'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { listTime, type ConvRow } from '@/components/m6/chat';
import { Avatar } from '@/components/m6/Social';
import { StateInner } from '@/components/state/StateScreen';
import { api } from '@/lib/api';
import { useRealtimeEvent } from '@/lib/realtime';
import s from './page.module.css';

/* eslint-disable @next/next/no-img-element */
/** SCR-19 · Hộp thư (132:446) và bản rỗng (132:520). Tìm theo tên / email người kia (không theo nội dung — tin được mã hóa). */
export default function Inbox() {
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<ConvRow[] | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const load = useCallback(() => {
    api<{ data: ConvRow[] }>(`/conversations?q=${encodeURIComponent(q.trim())}`).then((r) => (setRows(r.data), setState('ok'))).catch(() => setState('error'));
  }, [q]);
  useEffect(() => {
    const t = setTimeout(load, q ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, q]);
  useRealtimeEvent('message.new', load);
  useRealtimeEvent('message.deleted', load);
  useRealtimeEvent('poll', load);

  return (
    <div className={s.body}>
      <div className={s.titleRow}>
        <h1>Hộp thoại</h1>
        <label className={s.search}>
          <img src="/figma/m6/f-search.svg" alt="" width={16} height={16} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo tên / email..." aria-label="Tìm hội thoại theo tên hoặc email" maxLength={100} />
        </label>
      </div>
      {state === 'loading' && !rows && <StateInner kind="loading" />}
      {state === 'error' && !rows && <StateInner kind="error" />}
      {rows && rows.length === 0 && !q && <p className={s.empty}>Chưa có cuộc trò chuyện nào. Chọn một người bạn để bắt đầu. <Link href="/ban-be/">Đến danh sách bạn bè →</Link></p>}
      {rows && rows.length === 0 && q && <p className={s.empty}>Không có hội thoại nào khớp “{q.trim()}”.</p>}
      {rows && rows.length > 0 && (
        <ul className={s.list}>
          {rows.map((c) => (
            <li key={c.id}>
              <Link href={`/tin-nhan/${c.id}/`} className={c.unread_count ? `${s.row} ${s.unread}` : s.row}>
                <Avatar user={c.user} size={54} online={c.is_online === true} />
                <span className={s.text}>
                  <b>{c.user.name}</b>
                  <span>{c.last_message}</span>
                </span>
                <span className={s.side}>
                  <time>{listTime(c.last_message_at)}</time>
                  {c.unread_count > 0 && <i aria-label={`${c.unread_count} tin chưa đọc`}>{c.unread_count > 99 ? '99+' : c.unread_count}</i>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className={s.divider} />
    </div>
  );
}
