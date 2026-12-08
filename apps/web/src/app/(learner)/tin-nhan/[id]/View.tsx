'use client';
/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { showActionError } from '@/components/GlobalToasts';
import { ReportDialog, type ReportTargetInfo } from '@/components/m2/ReportDialog';
import { clock, dayLabel, EMOJI, listTime, newClientId, sameDay, type ConvHead, type ConvRow, type Msg } from '@/components/m6/chat';
import { Avatar, FriendMenu, useToast } from '@/components/m6/Social';
import { StateInner } from '@/components/state/StateScreen';
import { api, ApiError, apiUpload } from '@/lib/api';
import { useRealtime, useRealtimeEvent } from '@/lib/realtime';
import { usePathSegment } from '@/lib/route';
import s from './View.module.css';

const MAX_FILE = 10 * 1024 * 1024;
const fileSize = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/**
 * SCR-20 · Khung chat (140:561) và bản chỉ đọc sau khi hủy kết bạn (140:671).
 * Trạng thái tin: Đang gửi… / Gửi lỗi (Gửi lại · Xóa) / Đã xem ✓✓. Emoji, tệp đính kèm (ảnh JPG/PNG, PDF ≤ 10 MB),
 * menu "⋯" trên từng tin (Thu hồi tin của mình / Báo cáo tin của người kia) — docs/15 ý 8, 9, 10.
 */
export default function View() {
  const id = usePathSegment(1);
  const { refreshBadges } = useRealtime();
  const [head, setHead] = useState<ConvHead | null>(null);
  const [list, setList] = useState<ConvRow[]>([]);
  const [q, setQ] = useState('');
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [more, setMore] = useState(false);
  const [state, setState] = useState<'loading' | 'ok' | 'not-found' | 'error'>('loading');
  const [text, setText] = useState('');
  const [emoji, setEmoji] = useState(false);
  const [plus, setPlus] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const [report, setReport] = useState<ReportTargetInfo | null>(null);
  const [atBottom, setAtBottom] = useState(true);
  const [, toast, toastEl] = useToast();
  const area = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const stick = useRef(true);

  const loadList = useCallback(() => {
    api<{ data: ConvRow[] }>(`/conversations?q=${encodeURIComponent(q.trim())}`).then((r) => setList(r.data)).catch(() => {});
  }, [q]);
  useEffect(() => {
    const t = setTimeout(loadList, q ? 300 : 0);
    return () => clearTimeout(t);
  }, [loadList, q]);

  const merge = (incoming: Msg[]) => setMsgs((cur) => {
    const map = new Map(cur.map((m) => [m.client_message_id + (m.mine ? '' : m.id), m]));
    for (const m of incoming) {
      const key = m.client_message_id + (m.mine ? '' : m.id);
      map.set(key, { ...map.get(key), ...m, local: undefined });
    }
    return [...map.values()].sort((a, b) => (a.local && !b.local ? 1 : !a.local && b.local ? -1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  });

  const loadHead = useCallback(() => api<ConvHead>(`/conversations/${encodeURIComponent(id)}`).then(setHead), [id]);
  useEffect(() => {
    if (!id || id === '_') return;
    setState('loading');
    setMsgs([]);
    stick.current = true;
    Promise.all([loadHead(), api<{ data: Msg[]; has_more: boolean; other_last_read_id: string | null }>(`/conversations/${encodeURIComponent(id)}/messages?limit=50`)])
      .then(([, r]) => {
        setMsgs([...r.data].reverse());
        setMore(r.has_more);
        setState('ok');
      })
      .catch((e) => setState(e instanceof ApiError && e.status === 404 ? 'not-found' : 'error'));
  }, [id, loadHead]);

  const newest = msgs.filter((m) => !m.local).at(-1)?.id;
  // Đánh dấu đã đọc khi có tin mới của người kia và tab đang mở.
  const lastOther = [...msgs].reverse().find((m) => !m.mine && !m.local)?.id;
  useEffect(() => {
    if (!lastOther || document.visibilityState !== 'visible') return;
    api(`/conversations/${id}/read`, { method: 'POST', body: { last_read_message_id: lastOther } }).then(() => (refreshBadges(), loadList())).catch(() => {});
  }, [lastOther, id, refreshBadges, loadList]);

  // Cuộn xuống cuối khi có tin mới (nếu đang ở cuối).
  useLayoutEffect(() => {
    const el = area.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [msgs]);
  const onScroll = () => {
    const el = area.current;
    if (!el) return;
    const bottom = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
    stick.current = bottom;
    setAtBottom(bottom);
  };
  const older = async () => {
    const first = msgs.find((m) => !m.local);
    if (!first) return;
    const el = area.current;
    const h = el?.scrollHeight ?? 0;
    const r = await api<{ data: Msg[]; has_more: boolean }>(`/conversations/${id}/messages?before=${first.id}&limit=50`);
    stick.current = false;
    merge(r.data);
    setMore(r.has_more);
    requestAnimationFrame(() => el && (el.scrollTop = el.scrollHeight - h));
  };

  // Realtime + dự phòng hỏi lại.
  useRealtimeEvent('message.new', (p) => {
    if (p.conversation_id === id) merge([p as unknown as Msg]);
    loadList();
  });
  useRealtimeEvent('message.read', (p) => p.conversation_id === id && setHead((h) => (h ? { ...h, other_last_read_id: String(p.last_read_id) } : h)));
  useRealtimeEvent('message.deleted', (p) => {
    if (p.conversation_id === id) setMsgs((cur) => cur.map((m) => (m.id === p.id ? { ...m, deleted: true, body: null, attachment: null } : m)));
    loadList();
  });
  useRealtimeEvent('friend.removed', () => void loadHead());
  useRealtimeEvent('friend.added', () => void loadHead());
  useRealtimeEvent('presence.changed', () => void loadHead());
  useRealtimeEvent('poll', () => {
    if (state !== 'ok') return;
    api<{ data: Msg[]; other_last_read_id: string | null }>(`/conversations/${id}/messages?limit=50${newest ? `&after=${newest}` : ''}`)
      .then((r) => (merge(r.data), setHead((h) => (h ? { ...h, other_last_read_id: r.other_last_read_id } : h)))).catch(() => {});
    loadList();
  });

  const deliver = async (m: Msg, uploadId?: string) => {
    try {
      const saved = await api<Msg>(`/conversations/${id}/messages`, { method: 'POST', body: { client_message_id: m.client_message_id, body: m.body ?? '', attachment_upload_id: uploadId } });
      merge([saved]);
      loadList();
    } catch (x) {
      setMsgs((cur) => cur.map((y) => (y.client_message_id === m.client_message_id && y.mine ? { ...y, local: 'failed' } : y)));
      if (x instanceof ApiError && x.code === 'CONVERSATION_READ_ONLY') void loadHead();
      else if (x instanceof ApiError && x.status === 429) toast(x.message);
    }
  };
  const pending = useRef(new Map<string, { file?: File; uploadId?: string }>());
  const send = (body: string, file?: File) => {
    const m: Msg = { id: `~${Date.now()}`, conversation_id: id, sender_id: '', mine: true, client_message_id: newClientId(), body: body || null, deleted: false, created_at: new Date().toISOString(),
      attachment: file ? { name: file.name, size: file.size, mime: file.type, url: '' } : null, local: 'sending' };
    stick.current = true;
    setMsgs((cur) => [...cur, m]);
    pending.current.set(m.client_message_id, { file });
    void attempt(m);
  };
  const attempt = async (m: Msg) => {
    const p = pending.current.get(m.client_message_id) ?? {};
    let uploadId = p.uploadId;
    if (p.file && !uploadId) {
      try {
        uploadId = (await apiUpload('message_file', p.file, p.file.name)).upload_id;
        pending.current.set(m.client_message_id, { ...p, uploadId });
      } catch (x) {
        setMsgs((cur) => cur.map((y) => (y.client_message_id === m.client_message_id ? { ...y, local: 'failed' } : y)));
        if (x instanceof ApiError) toast(x.body.details?.fields?.file ?? x.message);
        return;
      }
    }
    await deliver(m, uploadId);
  };
  const retry = (m: Msg) => {
    setMsgs((cur) => cur.map((y) => (y.client_message_id === m.client_message_id ? { ...y, local: 'sending' } : y)));
    void attempt(m);
  };
  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const body = text.trim();
    if (!body) return;
    if (body.length > 2000) return toast('Tin nhắn tối đa 2000 ký tự');
    setText('');
    setEmoji(false);
    send(body);
  };
  const pick = (accept: string) => {
    setPlus(false);
    if (!fileRef.current) return;
    fileRef.current.accept = accept;
    fileRef.current.click();
  };
  const onFile = (f: File | undefined) => {
    if (!f) return;
    if (!['image/jpeg', 'image/png', 'application/pdf'].includes(f.type)) return toast('Chỉ gửi được ảnh JPG/PNG hoặc PDF');
    if (f.size > MAX_FILE) return toast('Tệp tối đa 10 MB');
    send('', f);
  };
  const recall = async (m: Msg) => {
    setMenu(null);
    try {
      await api(`/messages/${m.id}`, { method: 'DELETE' });
      setMsgs((cur) => cur.map((y) => (y.id === m.id ? { ...y, deleted: true, body: null, attachment: null } : y)));
      loadList();
    } catch {
      showActionError();
    }
  };

  if (state !== 'ok' || !head) return <StateInner kind={state === 'ok' ? 'loading' : state} />;
  const lastReadMine = head.other_last_read_id ? [...msgs].reverse().find((m) => m.mine && !m.local && m.id <= head.other_last_read_id!)?.id : undefined;

  return (
    <div className={s.body}>
      <aside className={s.left}>
        <h1>Hộp thoại</h1>
        <label className={s.search}>
          <img src="/figma/m6/f-search.svg" alt="" width={16} height={16} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo tên / email..." aria-label="Tìm hội thoại" maxLength={100} />
        </label>
        <ul className={s.convs}>
          {list.map((c) => (
            <li key={c.id}>
              <Link href={`/tin-nhan/${c.id}/`} className={c.id === id ? `${s.conv} ${s.convOn}` : s.conv} aria-current={c.id === id ? 'page' : undefined}>
                <Avatar user={c.user} size={50} />
                <b className={c.unread_count && c.id !== id ? s.bold : undefined}>{c.user.name}</b>
                <span className={c.unread_count && c.id !== id ? s.bold : undefined}>{c.last_message}</span>
                <time>{listTime(c.last_message_at)}</time>
              </Link>
            </li>
          ))}
        </ul>
      </aside>

      <section className={s.panel} aria-label={`Trò chuyện với ${head.user.name}`}>
        <header className={s.head}>
          <Avatar user={head.user} size={54} online={head.is_online === true} />
          <b>{head.user.name}</b>
          <span>{head.read_only ? 'Không còn là bạn bè' : head.is_online ? 'Đang hoạt động' : 'Không hoạt động'}</span>
          {!head.read_only && (
            <FriendMenu user={head.user} onUnfriended={() => void loadHead()} className={s.headMenu} trigger={(open, toggle) => (
              <button type="button" className={s.dots} onClick={toggle} aria-haspopup="menu" aria-expanded={open} aria-label="Thao tác"><img src="/figma/m6/f-dots.svg" alt="" width={41} height={37} /></button>
            )} />
          )}
        </header>

        <div className={s.area} ref={area} onScroll={onScroll} aria-live="polite">
          {more && <button type="button" className={s.older} onClick={() => void older()}>Xem tin cũ hơn</button>}
          {msgs.map((m, i) => {
            const prev = msgs[i - 1];
            const showDay = !prev || !sameDay(prev.created_at, m.created_at);
            const body = m.deleted ? <i className={s.recalled}>Tin nhắn đã bị thu hồi</i> : (
              <>
                {m.attachment && (m.attachment.mime.startsWith('image/') && m.attachment.url
                  ? <a href={m.attachment.url} target="_blank" rel="noopener noreferrer"><img className={s.img} src={m.attachment.url} alt={m.attachment.name ?? 'Ảnh'} /></a>
                  : <a className={s.file} href={m.attachment.url || undefined} target="_blank" rel="noopener noreferrer">📎 {m.attachment.name ?? 'Tệp'} · {fileSize(m.attachment.size)}</a>)}
                {m.body && <span className={s.text}>{m.body}</span>}
              </>
            );
            return (
              <div key={m.mine ? m.client_message_id : m.id}>
                {showDay && <div className={s.day}><span>{dayLabel(m.created_at)}</span></div>}
                <div className={m.mine ? s.outRow : s.inRow}>
                  {!m.mine && <Avatar user={head.user} size={50} />}
                  <div className={s.stack}>
                    <div className={s.bubbleRow}>
                      <div className={`${s.bubble} ${m.mine ? (m.local === 'failed' ? s.failed : m.local === 'sending' ? s.sending : s.out) : s.in}`} title={clock(m.created_at)}>{body}</div>
                      {!m.local && !m.deleted && (
                        <div className={s.msgMenu}>
                          <button type="button" className={s.msgDots} onClick={() => setMenu(menu === m.id ? null : m.id)} aria-haspopup="menu" aria-expanded={menu === m.id} aria-label="Thao tác với tin nhắn">⋯</button>
                          {menu === m.id && (
                            <div className={s.pop} role="menu">
                              {m.mine
                                ? <button type="button" role="menuitem" onClick={() => void recall(m)}>Thu hồi</button>
                                : <button type="button" role="menuitem" onClick={() => (setMenu(null), setReport({ type: 'MESSAGE', id: m.id, title: (m.body ?? 'Tệp đính kèm').slice(0, 80), meta: `Tin nhắn của ${head.user.name}` }))}>Báo cáo</button>}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    {!m.mine && <span className={s.meta}>{clock(m.created_at)}</span>}
                    {m.mine && m.local === 'sending' && <span className={s.meta}>Đang gửi...</span>}
                    {m.mine && m.local === 'failed' && (
                      <span className={`${s.meta} ${s.failMeta}`}>
                        <img src="/figma/m6/c-alert.svg" alt="" width={24} height={24} />Gửi lỗi <button type="button" onClick={() => retry(m)}>Gửi lại</button>
                        <button type="button" onClick={() => (pending.current.delete(m.client_message_id), setMsgs((cur) => cur.filter((y) => y !== m)))}>Xóa</button>
                      </span>
                    )}
                    {m.mine && !m.local && m.id === lastReadMine && <span className={s.meta}>Đã xem ✓✓</span>}
                  </div>
                </div>
              </div>
            );
          })}
          {msgs.length === 0 && <p className={s.hello}>Hãy gửi lời chào tới {head.user.name}!</p>}
        </div>
        {!atBottom && <button type="button" className={s.down} onClick={() => { stick.current = true; if (area.current) area.current.scrollTop = area.current.scrollHeight; }} aria-label="Xuống tin mới nhất"><img src="/figma/m6/c-down.svg" alt="" width={35} height={35} /></button>}

        {head.read_only ? (
          <p className={s.readonly}>Bạn không còn là bạn bè của người này</p>
        ) : (
          <form className={s.composer} onSubmit={submit}>
            <div className={s.plusWrap}>
              <button type="button" className={s.icon} onClick={() => setPlus((v) => !v)} aria-haspopup="menu" aria-expanded={plus} aria-label="Thêm"><img src="/figma/m6/c-plus.svg" alt="" width={35} height={35} /></button>
              {plus && (
                <div className={`${s.pop} ${s.popUp}`} role="menu">
                  <button type="button" role="menuitem" onClick={() => pick('image/jpeg,image/png')}>Gửi ảnh</button>
                  <button type="button" role="menuitem" onClick={() => pick('application/pdf')}>Gửi tệp</button>
                </div>
              )}
            </div>
            <button type="button" className={s.icon} onClick={() => pick('image/jpeg,image/png,application/pdf')} aria-label="Đính kèm tệp"><img src="/figma/m6/c-attach.svg" alt="" width={16} height={32} /></button>
            <div className={s.plusWrap}>
              <button type="button" className={s.icon} onClick={() => setEmoji((v) => !v)} aria-haspopup="dialog" aria-expanded={emoji} aria-label="Chèn emoji"><img src="/figma/m6/c-emoji.svg" alt="" width={44} height={44} /></button>
              {emoji && (
                <div className={s.emojis} role="dialog" aria-label="Emoji">
                  {EMOJI.map((e) => <button key={e} type="button" onClick={() => { setText((t) => (t + e).slice(0, 2000)); input.current?.focus(); }}>{e}</button>)}
                </div>
              )}
            </div>
            <textarea ref={input} className={s.input} value={text} rows={1} maxLength={2000} placeholder="Nhập tin nhắn...." aria-label="Nhập tin nhắn"
              onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }} />
            <button type="submit" className={s.send} disabled={!text.trim()}>Gửi</button>
            <input ref={fileRef} type="file" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
          </form>
        )}
      </section>
      <ReportDialog target={report} onClose={() => setReport(null)} onDone={(m) => (setReport(null), toast(m))} />
      {toastEl}
    </div>
  );
}
