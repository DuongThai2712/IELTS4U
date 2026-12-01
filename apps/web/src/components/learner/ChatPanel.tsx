'use client';
import { useEffect, useRef, useState } from 'react';
import { api, apiStream, apiUpload, ApiError } from '@/lib/api';
import s from './ChatPanel.module.css';

/* eslint-disable @next/next/no-img-element */
interface Msg { id: string; role: 'user' | 'assistant'; content: string; files?: string[]; error?: boolean }
interface Att { upload_id: string; name: string }

const QUICK = ['Tư vấn khóa học phù hợp', 'Giải đáp thắc mắc về IELTS', 'Gợi ý lộ trình học hiệu quả'];
const ACCEPT = 'image/jpeg,image/png,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const MAX = 5 * 1024 * 1024;
const KEY = 'ielts4u.chat.session';

/** AI Assistant (Figma 479:636): khung chat nổi mở từ nút chatbot. Trả lời được stream dần (SSE). */
export function ChatPanel({ onClose }: { onClose: () => void }) {
  const [sid, setSid] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [atts, setAtts] = useState<Att[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const abort = useRef<AbortController | null>(null);

  // Tiếp tục phiên chat gần nhất trong tab này (lịch sử lưu ở server).
  useEffect(() => {
    let id: string | null = null;
    try {
      id = sessionStorage.getItem(KEY);
    } catch {}
    if (!id) return;
    api<{ data: { id: string; role: 'user' | 'assistant'; content: string; attachments: { name: string }[] }[] }>(`/ai/chat/sessions/${encodeURIComponent(id)}/messages`)
      .then((r) => {
        setSid(id);
        setMsgs(r.data.map((m) => ({ id: m.id, role: m.role, content: m.content, files: m.attachments.map((a) => a.name) })));
      })
      .catch(() => undefined);
    return () => abort.current?.abort();
  }, []);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [msgs]);

  const pick = async (fs: FileList | null) => {
    setNote('');
    for (const f of Array.from(fs ?? [])) {
      if (atts.length >= 3) return setNote('Tối đa 3 tệp mỗi tin nhắn.');
      if (f.size > MAX || !ACCEPT.split(',').includes(f.type)) {
        setNote('Chỉ nhận ảnh JPG/PNG, PDF, DOCX dưới 5 MB.');
        continue;
      }
      try {
        const u = await apiUpload('chat_attachment', f, f.name);
        setAtts((a) => [...a, { upload_id: u.upload_id, name: f.name }]);
      } catch (e) {
        setNote(e instanceof ApiError ? e.message : 'Không tải được tệp.');
      }
    }
    if (file.current) file.current.value = '';
  };

  const send = async (content: string) => {
    const c = content.trim();
    if (!c || busy) return;
    setBusy(true);
    setNote('');
    const files = atts;
    setText('');
    setAtts([]);
    const aid = `a${Date.now()}`;
    setMsgs((m) => [...m, { id: `u${Date.now()}`, role: 'user', content: c, files: files.map((f) => f.name) }, { id: aid, role: 'assistant', content: '' }]);
    const patch = (fn: (m: Msg) => Msg) => setMsgs((m) => m.map((x) => (x.id === aid ? fn(x) : x)));
    try {
      let id = sid;
      if (!id) {
        id = (await api<{ id: string }>('/ai/chat/sessions', { method: 'POST' })).id;
        setSid(id);
        try {
          sessionStorage.setItem(KEY, id);
        } catch {}
      }
      abort.current = new AbortController();
      await apiStream(
        `/ai/chat/sessions/${encodeURIComponent(id)}/messages`,
        { content: c, attachments: files.map((f) => f.upload_id) },
        (ev, d) => {
          if (ev === 'delta') patch((x) => ({ ...x, content: x.content + String(d.text ?? '') }));
          else if (ev === 'done') patch((x) => ({ ...x, content: String(d.text ?? x.content) }));
          else if (ev === 'error') patch((x) => ({ ...x, content: x.content || String(d.message ?? 'Trợ lý AI đang bận.'), error: !x.content }));
        },
        abort.current.signal,
      );
    } catch (e) {
      patch((x) => ({ ...x, content: e instanceof ApiError ? e.message : 'Không gửi được tin nhắn. Vui lòng thử lại.', error: true }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={s.panel} role="dialog" aria-label="IELTS4U AI Assistant">
      <header className={s.head}>
        <span><img src="/figma/m1/chat-spark.svg" alt="" width={20} height={20} />IELTS4U AI Assistant</span>
        <button type="button" onClick={onClose} aria-label="Đóng"><img src="/figma/m1/chat-close.svg" alt="" width={16} height={16} /></button>
      </header>
      <div className={s.body} ref={list}>
        <div className={s.hello}>
          <img src="/figma/m1/chat-bot.svg" alt="" width={48} height={48} />
          <div className={s.botMsg}><p>Xin chào!</p><p>Mình là IELTS4U AI Assistant</p><p>Bạn cần mình hỗ trợ gì hôm nay?</p></div>
        </div>
        {!msgs.length && (
          <div className={s.quick}>
            {QUICK.map((q) => <button key={q} type="button" onClick={() => send(q)} disabled={busy}>{q}{'    →'}</button>)}
          </div>
        )}
        {msgs.map((m) =>
          m.role === 'user' ? (
            <div key={m.id} className={s.userMsg}>
              {m.content}
              {!!m.files?.length && <span className={s.files}>📎 {m.files.join(', ')}</span>}
            </div>
          ) : (
            <div key={m.id} className={`${s.botMsg} ${s.reply} ${m.error ? s.err : ''}`} aria-live="polite">{m.content || <span className={s.typing}>Đang trả lời…</span>}</div>
          ),
        )}
      </div>
      <form className={s.foot} onSubmit={(e) => { e.preventDefault(); void send(text); }}>
        {(atts.length > 0 || note) && (
          <div className={s.attRow}>
            {atts.map((a) => (
              <span key={a.upload_id} className={s.chip}>{a.name}<button type="button" aria-label={`Bỏ ${a.name}`} onClick={() => setAtts((x) => x.filter((y) => y.upload_id !== a.upload_id))}>×</button></span>
            ))}
            {note && <span className={s.note}>{note}</span>}
          </div>
        )}
        <div className={s.inputRow}>
          <label className={s.input}>
            <button type="button" className={s.clip} onClick={() => file.current?.click()} aria-label="Đính kèm ảnh, PDF hoặc DOCX (dưới 5 MB)">
              <img src="/figma/m1/chat-clip.svg" alt="" width={15} height={20} />
            </button>
            <input type="file" ref={file} hidden multiple accept={ACCEPT} onChange={(e) => void pick(e.target.files)} />
            <input value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} placeholder="Nhập câu hỏi của bạn..." aria-label="Nhập câu hỏi" />
          </label>
          <button type="submit" className={s.send} disabled={busy || !text.trim()} aria-label="Gửi"><img src="/figma/m1/chat-send.svg" alt="" width={20} height={17} /></button>
        </div>
      </form>
    </section>
  );
}
