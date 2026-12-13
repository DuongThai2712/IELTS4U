'use client';
import { useEffect, useRef, useState } from 'react';
import { api, apiUpload, ApiError } from '@/lib/api';
import type { AttemptView } from '@/lib/attempt';
import { SKILL_COLOR } from '@/lib/attempt';
import s from './WritingSection.module.css';

/* eslint-disable @next/next/no-img-element */
const words = (t: string) => (t.trim() ? t.trim().split(/\s+/).length : 0);
const MAX_IMAGES = 4;
const MAX_BYTES = 10 * 1024 * 1024;

/** Ô soạn bài: định dạng chỉ để trình bày; bài lưu và chấm là văn bản thuần (innerText). */
function Editor({ value, onChange, onBlur, spell, edRef }: { value: string; onChange: (t: string) => void; onBlur: () => void; spell: boolean; edRef: React.RefObject<HTMLDivElement | null> }) {
  useEffect(() => {
    const el = edRef.current;
    if (el && el.innerText !== value) el.innerText = value;
  }, [value, edRef]);
  return (
    <div
      ref={edRef}
      className={s.area}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-multiline="true"
      aria-label="Bài viết"
      data-placeholder="Type your essay here..."
      spellCheck={spell}
      onInput={(e) => onChange((e.currentTarget as HTMLDivElement).innerText)}
      onBlur={onBlur}
      onPaste={(e) => {
        // Dán dạng văn bản thuần, không mang định dạng / mã HTML ngoài vào.
        e.preventDefault();
        document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
      }}
    />
  );
}

interface Img { upload_id: string; url: string }

/** SCR22 Writing: đề + ô soạn; nút liên kết (🔗) chuyển sang tải ảnh bài viết tay → đọc chữ bằng AI → đưa vào ô soạn để sửa trước khi nộp. */
export function WritingSection({ view, texts, setText, flush }: { view: AttemptView; texts: Record<string, string>; setText: (id: string, t: string) => void; flush: () => void }) {
  const tasks = view.section.parts;
  const [ti, setTi] = useState(0);
  const task = tasks[ti];
  const [mode, setMode] = useState<'type' | 'hand'>('type');
  const [spell, setSpell] = useState(false);
  const [imgs, setImgs] = useState<Record<string, Img[]>>({});
  const [over, setOver] = useState(false);
  const [ocr, setOcr] = useState<{ state: 'idle' | 'uploading' | 'reading' | 'failed'; msg?: string }>({ state: 'idle' });
  const ed = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const runToken = useRef(0);
  const color = SKILL_COLOR.WRITING;
  const text = texts[task.id] ?? '';
  const list = imgs[task.id] ?? [];
  const cmd = (c: string) => {
    ed.current?.focus();
    document.execCommand(c);
  };

  async function runOcr(items: Img[]) {
    const token = ++runToken.current;
    if (!items.length) return setOcr({ state: 'idle' });
    setOcr({ state: 'reading' });
    try {
      await api(`/attempts/${view.attempt_id}/writing/${task.id}/handwriting`, { method: 'POST', body: { upload_ids: items.map((i) => i.upload_id) } });
      for (let i = 0; i < 90 && token === runToken.current; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        const r = await api<{ status: string; text: string | null }>(`/attempts/${view.attempt_id}/writing/${task.id}/handwriting`);
        if (token !== runToken.current) return;
        if (r.status === 'DONE') {
          setText(task.id, r.text ?? '');
          setOcr({ state: 'idle' });
          setMode('type');
          return;
        }
        if (r.status === 'FAILED') return setOcr({ state: 'failed', msg: 'Không đọc được chữ trong ảnh. Vui lòng chụp rõ hơn hoặc gõ bài trực tiếp.' });
      }
    } catch (e) {
      if (token === runToken.current) setOcr({ state: 'failed', msg: e instanceof ApiError ? e.message : 'Không gửi được ảnh. Vui lòng thử lại.' });
    }
  }

  async function addFiles(files: FileList | File[]) {
    const room = MAX_IMAGES - list.length;
    const pick = [...files].filter((f) => /^image\/(jpeg|png)$/.test(f.type)).slice(0, room);
    if (!pick.length) return setOcr({ state: 'failed', msg: `Chỉ nhận ảnh JPG, PNG, tối đa ${MAX_IMAGES} ảnh.` });
    if (pick.some((f) => f.size > MAX_BYTES)) return setOcr({ state: 'failed', msg: 'Ảnh vượt quá 10 MB.' });
    setOcr({ state: 'uploading' });
    try {
      const added: Img[] = [];
      for (const f of pick) {
        const up = await apiUpload('handwriting', f, f.name);
        added.push({ upload_id: up.upload_id, url: URL.createObjectURL(f) });
      }
      const next = [...list, ...added];
      setImgs((m) => ({ ...m, [task.id]: next }));
      await runOcr(next);
    } catch (e) {
      setOcr({ state: 'failed', msg: e instanceof ApiError ? e.message : 'Không tải được ảnh. Vui lòng thử lại.' });
    }
  }
  function remove(id: string) {
    const next = list.filter((i) => i.upload_id !== id);
    setImgs((m) => ({ ...m, [task.id]: next }));
    void runOcr(next);
  }

  return (
    <div className={s.wrap} style={{ ['--c' as string]: color }}>
      <h1 className={s.task} style={{ color }}>WRITING TASK {task.order}</h1>
      <p className={s.spend}>{task.groups[0]?.instructions}</p>
      {/* Chia dọc (chủ dự án yêu cầu 13/12/2026): đề bài bên trái, phần viết bên phải, mỗi bên tự cuộn. */}
      <div className={s.split}>
        <div className={s.left}>
          <p className={s.req}>Phần yêu cầu đề bài</p>
          <section className={s.prompt} aria-label="Phần câu hỏi">
            <div className={s.promptText}>{task.stimulus.prompt ?? task.title}</div>
            {task.stimulus.image_url && <img src={task.stimulus.image_url} alt="Biểu đồ của đề bài" className={s.promptImg} />}
          </section>
        </div>

      <div className={s.editor}>
        <div className={s.tools}>
          <div className={s.groups} role="toolbar" aria-label="Công cụ soạn thảo">
            <div className={`${s.group} ${s.groupUndo}`}>
              <button type="button" className={s.tool} onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('undo')} aria-label="Hoàn tác"><img src="/figma/m1/ed-undo.svg" alt="" /></button>
              <button type="button" className={s.tool} onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('redo')} aria-label="Làm lại"><img src="/figma/m1/ed-redo.svg" alt="" /></button>
            </div>
            <div className={s.group}>
              <button type="button" className={s.tool} onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('bold')} aria-label="In đậm"><img src="/figma/m1/ed-bold.svg" alt="" /></button>
              <button type="button" className={s.tool} onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('italic')} aria-label="In nghiêng"><img src="/figma/m1/ed-italic.svg" alt="" /></button>
              <button type="button" className={s.tool} onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('underline')} aria-label="Gạch chân"><img src="/figma/m1/ed-underline.svg" alt="" /></button>
            </div>
            <div className={s.group}>
              <button type="button" className={s.tool} onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('insertUnorderedList')} aria-label="Danh sách"><img src="/figma/m1/ed-bullet.svg" alt="" /></button>
              <button type="button" className={s.tool} onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('insertOrderedList')} aria-label="Danh sách số"><img src="/figma/m1/ed-number.svg" alt="" /></button>
              <button type="button" className={`${s.tool} ${mode === 'hand' ? s.toolOn : ''}`} onClick={() => setMode(mode === 'hand' ? 'type' : 'hand')} aria-pressed={mode === 'hand'} aria-label="Tải ảnh bài viết tay"><img src="/figma/m1/ed-link.svg" alt="" /></button>
              <button type="button" className={`${s.tool} ${spell ? s.toolOn : ''}`} onClick={() => setSpell(!spell)} aria-pressed={spell} aria-label="Kiểm tra chính tả"><img src="/figma/m1/ed-abc.svg" alt="" /></button>
            </div>
          </div>
          <span className={s.count}>Words Count: <b>{words(text)}</b></span>
        </div>

        {mode === 'type' ? (
          <Editor key={task.id} value={text} onChange={(t) => setText(task.id, t)} onBlur={flush} spell={spell} edRef={ed} />
        ) : (
          <>
            <p className={s.hwTitle} style={{ color }}>Tải ảnh bài viết tay</p>
            <div
              className={`${s.drop} ${over ? s.dropOver : ''}`}
              role="button"
              tabIndex={0}
              aria-label="Kéo thả ảnh hoặc chọn ảnh từ máy"
              onClick={() => fileRef.current?.click()}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileRef.current?.click()}
              onDragOver={(e) => (e.preventDefault(), setOver(true))}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => (e.preventDefault(), setOver(false), void addFiles(e.dataTransfer.files))}
            >
              {list.length ? (
                <div className={s.thumbs}>
                  {list.map((i, n) => (
                    <div key={i.upload_id} className={s.thumb}>
                      <img src={i.url} alt={`Trang ${n + 1}`} />
                      <button type="button" className={s.remove} onClick={(e) => (e.stopPropagation(), remove(i.upload_id))} aria-label={`Bỏ ảnh trang ${n + 1}`}>X</button>
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  <img src="/figma/m1/upload-cloud.svg" alt="" width={100} height={100} />
                  <p>Kéo thả ảnh hoặc chọn ảnh từ máy vào đây</p>
                </>
              )}
              <input ref={fileRef} type="file" accept="image/jpeg,image/png" multiple hidden onChange={(e) => e.target.files && void addFiles(e.target.files)} />
            </div>
            <p className={s.limit}>Dung lượng tối đa: 10 MB</p>
            {ocr.state !== 'idle' && (
              <p className={`${s.status} ${ocr.state === 'failed' ? s.err : ''}`} role="status">
                {ocr.state === 'uploading' ? 'Đang tải ảnh…' : ocr.state === 'reading' ? 'Đang nhận dạng chữ viết tay… Văn bản sẽ hiện trong ô soạn thảo để bạn kiểm tra và sửa.' : ocr.msg}
              </p>
            )}
          </>
        )}
      </div>
      </div>

      {tasks.length > 1 && (
        <nav className={s.nav} aria-label="Chọn task">
          {tasks.map((t, i) => (
            <button key={t.id} type="button" className={`${s.navBtn} ${i === ti ? s.navOn : ''}`} aria-current={i === ti ? 'true' : undefined} onClick={() => (flush(), setTi(i), setMode('type'), setOcr({ state: 'idle' }))}>Task {t.order}</button>
          ))}
        </nav>
      )}
    </div>
  );
}
