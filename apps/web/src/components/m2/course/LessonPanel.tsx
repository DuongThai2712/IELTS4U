'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, apiPutBinary, apiUpload, ApiError } from '@/lib/api';
import { fileSize, LESSON_LABEL, type LessonType } from '@/lib/content';
import { clock, parseCsv, type Card, type LessonDetail, type Question } from './types';
import s from './CourseEditor.module.css';

const TYPES: LessonType[] = ['VIDEO', 'READING', 'EXERCISE', 'FLASHCARD_SET'];
const CHUNK = 8 * 1024 * 1024;

interface Props {
  lessonId: string;
  pos: { ci: number; li: number };
  editable: boolean;
  canLibrary: boolean;
  onChanged: () => void;
  registerSave: (fn: (() => Promise<boolean>) | null) => void;
  onToast: (m: string) => void;
}

/** Cột "Soạn bài học" của SCR40 (40a Video · 40b Bài đọc · 40c Bài tập · Flashcard) + thẻ "Video · Bài n". */
export function LessonPanel({ lessonId, pos, editable, canLibrary, onChanged, registerSave, onToast }: Props) {
  const [l, setL] = useState<LessonDetail | null>(null);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [body, setBody] = useState('');
  const [minutes, setMinutes] = useState('');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [library, setLibrary] = useState<{ id: string; title: string }[]>([]);
  const [cards, setCards] = useState<Card[]>([]);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);
  const [upload, setUpload] = useState<{ name: string; size: number; sent: number } | null>(null);
  const [libOpen, setLibOpen] = useState(false);
  const [libQ, setLibQ] = useState('');
  const [libRows, setLibRows] = useState<{ id: string; title: string; type: string }[]>([]);
  const [error, setError] = useState('');
  const csvInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);
  const subInput = useRef<HTMLInputElement>(null);

  const fill = (d: LessonDetail) => {
    setL(d);
    setTitle(d.title);
    setDesc(d.description ?? '');
    setBody(d.body_markdown ?? '');
    setMinutes(d.reading_minutes ? String(d.reading_minutes) : '');
    setQuestions(d.exercise?.questions ?? []);
    setLibrary(d.exercise?.library.map((x) => ({ id: x.id, title: x.title })) ?? []);
    setCards(d.cards ?? []);
    setDirty(false);
  };

  const load = useCallback(async () => {
    try {
      fill(await api<LessonDetail>(`/mod/lessons/${lessonId}`));
    } catch {
      setError('Không tải được bài học');
    }
  }, [lessonId]);
  useEffect(() => {
    void load();
  }, [load]);

  // Video đang chuyển mã: cập nhật thẻ "Video · Bài n".
  const vStatus = l?.video?.status;
  useEffect(() => {
    if (vStatus !== 'PROCESSING') return;
    const t = setInterval(() => void load(), 4000);
    return () => clearInterval(t);
  }, [vStatus, load]);

  const save = useCallback(async (): Promise<boolean> => {
    if (!l || !dirty || !editable) return true;
    if (!title.trim()) {
      setError('Vui lòng nhập tên bài');
      return false;
    }
    setError('');
    const payload: Record<string, unknown> = { title: title.trim(), description: desc.trim() || null };
    if (l.type === 'READING') {
      payload.body_markdown = body;
      if (minutes) payload.reading_minutes = Number(minutes);
    }
    if (l.type === 'EXERCISE') payload.exercise = { questions, library_ids: library.map((x) => x.id) };
    try {
      let d = await api<LessonDetail>(`/mod/lessons/${l.id}`, { method: 'PATCH', body: payload });
      if (l.type === 'FLASHCARD_SET') {
        await api(`/mod/lessons/${l.id}/cards`, { method: 'PUT', body: { cards: cards.filter((c) => c.front.trim() && c.back.trim()) } });
        d = await api<LessonDetail>(`/mod/lessons/${l.id}`);
      }
      fill(d);
      onChanged();
      return true;
    } catch (e) {
      setError(e instanceof ApiError ? Object.values(e.fields)[0] ?? e.message : 'Không lưu được bài học');
      return false;
    }
  }, [l, dirty, editable, title, desc, body, minutes, questions, library, cards, onChanged]);

  useEffect(() => {
    registerSave(save);
    return () => registerSave(null);
  }, [save, registerSave]);

  const changeType = async (t: LessonType) => {
    if (!l || t === l.type || !editable) return;
    const hasData = (l.video || l.body_markdown || (l.exercise?.questions.length ?? 0) > 0 || (l.cards?.length ?? 0) > 0);
    if (hasData && !window.confirm(`Đổi sang “${LESSON_LABEL[t]}” sẽ bỏ nội dung hiện tại của bài. Tiếp tục?`)) return;
    try {
      fill(await api<LessonDetail>(`/mod/lessons/${l.id}`, { method: 'PATCH', body: { type: t, title: title.trim() || l.title } }));
      onChanged();
    } catch (e) {
      onToast(e instanceof ApiError ? e.message : 'Không đổi được loại bài');
    }
  };

  // ───── Video: tải theo phần 8 MB, tiếp tục được nếu đứt mạng ─────
  const uploadVideo = async (f: File) => {
    if (!l) return;
    if (f.size > 2 * 1024 ** 3) return onToast('Video tối đa 2 GB');
    setUpload({ name: f.name, size: f.size, sent: 0 });
    try {
      const v = await api<{ id: string; received: number }>('/mod/videos', { method: 'POST', body: { size: f.size, name: f.name } });
      let off = 0;
      while (off < f.size) {
        const part = f.slice(off, off + CHUNK);
        let tries = 0;
        for (;;) {
          try {
            const r = await apiPutBinary<{ received: number }>(`/mod/videos/${v.id}/chunk?offset=${off}`, part);
            off = r.received;
            break;
          } catch (e) {
            if (e instanceof ApiError && e.code === 'OFFSET_MISMATCH') {
              off = Number(e.body.details?.received ?? off);
              break;
            }
            if (++tries >= 3) throw e;
            await new Promise((res) => setTimeout(res, 1500 * tries));
          }
        }
        setUpload({ name: f.name, size: f.size, sent: off });
      }
      fill(await api<LessonDetail>(`/mod/lessons/${l.id}`, { method: 'PATCH', body: { video_id: v.id } }));
      onChanged();
    } catch (e) {
      onToast(e instanceof ApiError ? e.message : 'Tải video thất bại. Vui lòng thử lại.');
    } finally {
      setUpload(null);
    }
  };

  const uploadSubtitle = async (f: File) => {
    if (!l) return;
    try {
      const up = await apiUpload('subtitle', f, f.name);
      fill(await api<LessonDetail>(`/mod/lessons/${l.id}`, { method: 'PATCH', body: { subtitle_upload_id: up.upload_id } }));
    } catch (e) {
      onToast(e instanceof ApiError ? e.message : 'Phụ đề phải là tệp .vtt (WebVTT)');
    }
  };

  // ───── CSV: thẻ (mặt trước, mặt sau, ví dụ, phiên âm, từ đồng nghĩa) / câu hỏi (câu hỏi, đáp án, giải thích) ─────
  const importCsv = async (f: File) => {
    if (!l) return;
    if (f.size > 1024 * 1024) return onToast('Tệp CSV tối đa 1 MB');
    const rows = parseCsv(await f.text());
    if (l.type === 'FLASHCARD_SET') {
      try {
        const r = await api<{ cards: Card[]; errors: { line: number }[] }>(`/mod/lessons/${l.id}/cards/import`, { method: 'POST', body: { csv: await f.text() } });
        setCards((cur) => [...cur, ...r.cards].slice(0, 500));
        setDirty(true);
        onToast(`Đã đọc ${r.cards.length} thẻ${r.errors.length ? ` · bỏ qua ${r.errors.length} dòng lỗi` : ''}. Bấm “Lưu nháp” để lưu.`);
      } catch (e) {
        onToast(e instanceof ApiError ? Object.values(e.fields)[0] ?? e.message : 'Không đọc được tệp CSV');
      }
      return;
    }
    const body = /^(câu hỏi|question)/i.test(rows[0]?.[0] ?? '') ? rows.slice(1) : rows;
    const qs = body.filter((r) => r[0]?.trim() && r[1]?.trim()).map((r): Question => ({ type: 'SHORT_ANSWER', prompt: r[0].trim(), answer_key: { accept: r[1].split('|').map((x) => x.trim()).filter(Boolean) }, explanation: r[2]?.trim() || null }));
    setQuestions((cur) => [...cur, ...qs].slice(0, 100));
    setDirty(true);
    onToast(`Đã đọc ${qs.length} câu hỏi. Bấm “Lưu nháp” để lưu.`);
  };

  const searchLibrary = async () => {
    try {
      const r = await api<{ data: { id: string; title: string; type: string }[] }>(`/mod/library?status=VISIBLE&page_size=20${libQ ? `&q=${encodeURIComponent(libQ)}` : ''}`);
      setLibRows(r.data.filter((x) => x.type === 'QUESTION' || x.type === 'SAMPLE_ANSWER'));
    } catch {
      setLibRows([]);
    }
  };

  if (error && !l) return <section className={s.panel}><p className={s.err}>{error}</p></section>;
  if (!l) return <section className={s.panel}><p className={s.muted}>Đang tải…</p></section>;

  const v = l.video;
  const ans = (q: Question) => (q.answer_key.accept ?? (q.answer_key.choice ? [q.answer_key.choice] : q.answer_key.choices ?? [])).join(' | ');

  return (
    <>
      <fieldset className={s.panel} disabled={!editable}>
        <div className={s.pHead}><h2>Soạn bài học</h2><span>Bài {pos.li} / Chương {pos.ci}</span></div>
        <div className={s.field}><span>Loại bài học</span>
          <div className={s.chips}>
            {TYPES.map((t) => <button key={t} type="button" className={l.type === t ? s.chipOn : s.chip} onClick={() => void changeType(t)} aria-pressed={l.type === t}>{LESSON_LABEL[t]}</button>)}
          </div>
        </div>
        <label className={s.field}><span>Tên bài <em>*</em></span>
          <input value={title} onChange={(e) => { setTitle(e.target.value.slice(0, 200)); setDirty(true); }} onBlur={() => void save()} />
        </label>

        {l.type === 'VIDEO' && (
          <>
            <label className={s.field}><span>Mô tả bài học</span>
              <textarea value={desc} onChange={(e) => { setDesc(e.target.value.slice(0, 2000)); setDirty(true); }} onBlur={() => void save()} />
            </label>
            <div className={s.field}><span>Phụ đề (tùy chọn)</span>
              <input ref={subInput} type="file" hidden accept=".vtt,text/vtt" onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadSubtitle(f); e.target.value = ''; }} />
              <button type="button" className={s.fileBox} onClick={() => subInput.current?.click()}>{l.subtitle ? `${l.subtitle.name ?? 'phu-de.vtt'} · bấm để thay` : 'Tải tệp .vtt · tiếng Việt / tiếng Anh'}</button>
            </div>
          </>
        )}

        {l.type === 'READING' && (
          <>
            <label className={s.field}><span>Nội dung bài đọc <em>*</em></span>
              <textarea className={s.tall} value={body} onChange={(e) => { setBody(e.target.value.slice(0, 100000)); setDirty(true); }} onBlur={() => void save()} placeholder="Hỗ trợ Markdown: **đậm**, *nghiêng*, # tiêu đề, danh sách, [liên kết](https://…)" />
            </label>
            <label className={s.field}><span>Thời gian đọc ước tính</span>
              <span className={s.unit}><input type="number" min={1} max={600} value={minutes} onChange={(e) => { setMinutes(e.target.value); setDirty(true); }} onBlur={() => void save()} placeholder="Tự tính theo độ dài" /> phút</span>
            </label>
          </>
        )}

        {l.type === 'EXERCISE' && (
          <div className={s.field}>
            <div className={s.listHead}><span>Câu hỏi ({questions.length + library.length})</span>
              <input ref={csvInput} type="file" hidden accept=".csv,text/csv" onChange={(e) => { const f = e.target.files?.[0]; if (f) void importCsv(f); e.target.value = ''; }} />
              <button type="button" className={s.link} onClick={() => csvInput.current?.click()}>⇪ Nhập CSV</button>
            </div>
            <table className={s.grid}>
              <thead><tr><th>Câu hỏi</th><th>Đáp án đúng · Giải thích</th><th aria-label="Xóa" /></tr></thead>
              <tbody>
                {questions.map((q, i) => (
                  <tr key={q.id ?? `n${i}`}>
                    <td><textarea value={q.prompt} onChange={(e) => { const x = e.target.value; setQuestions((cur) => cur.map((y, j) => (j === i ? { ...y, prompt: x } : y))); setDirty(true); }} aria-label={`Câu ${i + 1}`} placeholder={`${i + 1}. Câu hỏi…`} /></td>
                    <td>
                      <input value={ans(q)} onChange={(e) => { const x = e.target.value; setQuestions((cur) => cur.map((y, j) => (j === i ? { ...y, type: 'SHORT_ANSWER', answer_key: { accept: x.split('|').map((z) => z.trim()).filter(Boolean) } } : y))); setDirty(true); }} placeholder="Đáp án (| cho biến thể)" aria-label={`Đáp án câu ${i + 1}`} />
                      <input value={q.explanation ?? ''} onChange={(e) => { const x = e.target.value; setQuestions((cur) => cur.map((y, j) => (j === i ? { ...y, explanation: x } : y))); setDirty(true); }} placeholder="Giải thích" aria-label={`Giải thích câu ${i + 1}`} />
                    </td>
                    <td><button type="button" className={s.x} onClick={() => { setQuestions((cur) => cur.filter((_, j) => j !== i)); setDirty(true); }} aria-label={`Xóa câu ${i + 1}`}>×</button></td>
                  </tr>
                ))}
                {library.map((x) => (
                  <tr key={x.id} className={s.libRow}>
                    <td colSpan={2}>📚 {x.title} <i>(thư viện)</i></td>
                    <td><button type="button" className={s.x} onClick={() => { setLibrary((cur) => cur.filter((y) => y.id !== x.id)); setDirty(true); }} aria-label="Bỏ câu hỏi thư viện">×</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className={s.rowLinks}>
              <button type="button" className={s.link} onClick={() => { setQuestions((cur) => [...cur, { type: 'SHORT_ANSWER', prompt: '', answer_key: { accept: [] }, explanation: null }]); setDirty(true); }}>+ Thêm câu hỏi</button>
              {canLibrary && <button type="button" className={s.link} onClick={() => { setLibOpen((o) => !o); void searchLibrary(); }}>+ Chèn từ thư viện</button>}
            </div>
            {libOpen && (
              <div className={s.lib}>
                <input value={libQ} onChange={(e) => setLibQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void searchLibrary()} placeholder="Tìm câu hỏi / bài mẫu đã duyệt…" aria-label="Tìm trong thư viện" />
                {libRows.map((x) => (
                  <button key={x.id} type="button" disabled={library.some((y) => y.id === x.id)} onClick={() => { setLibrary((cur) => [...cur, { id: x.id, title: x.title }]); setDirty(true); }}>{x.type === 'QUESTION' ? 'Câu hỏi' : 'Bài mẫu'} · {x.title}</button>
                ))}
                {!libRows.length && <span className={s.muted}>Không có nội dung phù hợp.</span>}
              </div>
            )}
          </div>
        )}

        {l.type === 'FLASHCARD_SET' && (
          <div className={s.field}>
            <div className={s.listHead}><span>Thẻ ({cards.length})</span>
              <input ref={csvInput} type="file" hidden accept=".csv,text/csv" onChange={(e) => { const f = e.target.files?.[0]; if (f) void importCsv(f); e.target.value = ''; }} />
              <button type="button" className={s.link} onClick={() => csvInput.current?.click()} title="Cột: mặt trước, mặt sau, ví dụ, phiên âm, từ đồng nghĩa (ngăn bởi ;)">⇪ Nhập CSV</button>
            </div>
            <table className={s.grid}>
              <thead><tr><th>Mặt trước</th><th>Mặt sau · Ví dụ</th><th aria-label="Xóa" /></tr></thead>
              <tbody>
                {cards.map((c, i) => (
                  <tr key={c.id ?? `n${i}`}>
                    <td>
                      <input className={s.front} value={c.front} onChange={(e) => { const x = e.target.value.slice(0, 500); setCards((cur) => cur.map((y, j) => (j === i ? { ...y, front: x } : y))); setDirty(true); }} placeholder="Từ / cụm từ" aria-label={`Mặt trước thẻ ${i + 1}`} />
                      {expanded === i
                        ? <input value={c.phonetic ?? ''} onChange={(e) => { const x = e.target.value.slice(0, 120); setCards((cur) => cur.map((y, j) => (j === i ? { ...y, phonetic: x } : y))); setDirty(true); }} placeholder="/phiên âm/ · (từ loại)" aria-label="Phiên âm" />
                        : <button type="button" className={s.more} onClick={() => setExpanded(i)}>{c.phonetic || c.synonyms?.length ? 'Phiên âm · đồng nghĩa' : '+ Phiên âm, đồng nghĩa'}</button>}
                    </td>
                    <td>
                      <input value={c.back} onChange={(e) => { const x = e.target.value.slice(0, 2000); setCards((cur) => cur.map((y, j) => (j === i ? { ...y, back: x } : y))); setDirty(true); }} placeholder="Nghĩa" aria-label={`Mặt sau thẻ ${i + 1}`} />
                      <input value={c.example ?? ''} onChange={(e) => { const x = e.target.value.slice(0, 2000); setCards((cur) => cur.map((y, j) => (j === i ? { ...y, example: x } : y))); setDirty(true); }} placeholder="Ví dụ" aria-label={`Ví dụ thẻ ${i + 1}`} />
                      {expanded === i && <input value={(c.synonyms ?? []).join('; ')} onChange={(e) => { const x = e.target.value.split(';').map((z) => z.trim()).filter(Boolean).slice(0, 8); setCards((cur) => cur.map((y, j) => (j === i ? { ...y, synonyms: x } : y))); setDirty(true); }} placeholder="Từ đồng nghĩa, ngăn bởi ;" aria-label="Từ đồng nghĩa" />}
                    </td>
                    <td><button type="button" className={s.x} onClick={() => { setCards((cur) => cur.filter((_, j) => j !== i)); setDirty(true); }} aria-label={`Xóa thẻ ${i + 1}`}>×</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button type="button" className={s.link} onClick={() => { setCards((cur) => [...cur, { front: '', back: '' }]); setDirty(true); setExpanded(null); }}>+ Thêm thẻ</button>
          </div>
        )}
        {error && <p className={s.err}>{error}</p>}
      </fieldset>

      {l.type === 'VIDEO' && (
        <section className={s.panel}>
          <h2>Video · Bài {pos.li}</h2>
          <input ref={videoInput} type="file" hidden accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov" onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadVideo(f); e.target.value = ''; }} />
          {upload ? (
            <>
              <div className={s.vFile}><span>MP4</span><div><b>{upload.name}</b><i>{fileSize(upload.size)} · đang tải lên {Math.floor((upload.sent / upload.size) * 100)}%</i></div></div>
              <div className={s.bar}><i style={{ width: `${(upload.sent / upload.size) * 100}%` }} /></div>
              <p className={s.muted}>Giữ trang này mở tới khi tải xong. Mạng chập chờn sẽ tự thử lại.</p>
            </>
          ) : v ? (
            <>
              <div className={s.vFile}><span>MP4</span><div><b>{v.name ?? 'video.mp4'}</b><i>{fileSize(v.size)}{v.duration_seconds ? ` · ${clock(v.duration_seconds)}` : ''} · {v.status === 'READY' ? 'sẵn sàng' : v.status === 'FAILED' ? 'lỗi' : 'tải lên xong'}</i></div></div>
              {v.status !== 'READY' && v.status !== 'FAILED' && <div className={s.bar}><i style={{ width: `${v.progress}%` }} /></div>}
              <p className={s.muted}>
                {v.status === 'READY' ? 'Video đã chuyển mã HLS, người học xem được.' : v.status === 'FAILED' ? 'Không chuyển mã được video. Hãy thử tệp MP4 (H.264) khác.' : `Đang chuyển mã sang HLS ${v.progress}% · có thể tiếp tục soạn, bài chỉ hiển thị khi chuyển mã xong.`}
              </p>
              {editable && <button type="button" className={s.small} onClick={() => videoInput.current?.click()}>Thay video</button>}
            </>
          ) : (
            <button type="button" className={s.drop} disabled={!editable} onClick={() => videoInput.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f && editable) void uploadVideo(f); }}>
              <i>⇪</i><b>Kéo thả video hoặc chọn từ máy</b><span>MP4, WebM, MOV · tối đa 2 GB</span>
            </button>
          )}
        </section>
      )}
    </>
  );
}
