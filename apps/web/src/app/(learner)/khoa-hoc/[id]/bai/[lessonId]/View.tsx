'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { showActionError } from '@/components/GlobalToasts';
import { Flashcards, type FlashCard } from '@/components/m2/learn/Flashcards';
import { HlsPlayer } from '@/components/m2/learn/HlsPlayer';
import { StateInner } from '@/components/state/StateScreen';
import { api, ApiError } from '@/lib/api';
import { fileSize, type LessonType } from '@/lib/content';
import { usePathSegment } from '@/lib/route';
import s from './View.module.css';

/* eslint-disable @next/next/no-img-element */
interface Tree { id: string; title: string; chapters: { id: string; title: string; lessons: { id: string; title: string; type: LessonType; completed: boolean }[] }[] }
interface Q { id: string; type: string; prompt: string; instructions?: string | null; options?: string[] | null; body_html?: string; source: string }
interface Lesson {
  id: string; course_id: string; chapter_id: string; title: string; type: LessonType; description: string | null; completed: boolean; position_seconds: number | null;
  prev_id: string | null; next_id: string | null; attachments: { id: string; name: string | null; size: number; url: string | null }[];
  video?: { hls_url: string; duration_seconds: number | null } | null; subtitle_url?: string | null;
  body_html?: string; reading_minutes?: number | null; questions?: Q[]; cards?: FlashCard[];
}
interface Result { correct: number; total: number; results: { id: string; correct: boolean; answer_key: { accept?: string[]; choice?: string; choices?: string[] } | null; explanation: string | null }[] }
const CHOICES: Record<string, string[]> = { TFNG: ['TRUE', 'FALSE', 'NOT GIVEN'], YNNG: ['YES', 'NO', 'NOT GIVEN'] };

/** SCR36 · Học bài (463:413): danh sách bài bên trái, video / bài đọc / bài tập bên phải; flashcard: SCR43 (2008:913). */
export default function View() {
  const courseId = usePathSegment(1);
  const lessonId = usePathSegment(3);
  const router = useRouter();
  const [tree, setTree] = useState<Tree | null>(null);
  const [l, setL] = useState<Lesson | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'not-found' | 'error' | 'locked'>('loading');
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  const loadTree = useCallback(async () => {
    const t = await api<Tree & { enrolled: boolean }>(`/courses/${encodeURIComponent(courseId)}`);
    setTree(t);
    return t;
  }, [courseId]);

  useEffect(() => {
    if (!courseId || courseId === '_' || !lessonId || lessonId === '_') return;
    setState('loading');
    setResult(null);
    setAnswers({});
    Promise.all([loadTree(), api<Lesson>(`/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}`)])
      .then(([t, x]) => {
        setL(x);
        setOpen((o) => ({ ...o, [x.chapter_id]: true, ...(Object.keys(o).length ? {} : { [t.chapters[0]?.id ?? '']: true }) }));
        setState('ok');
      })
      .catch((e) => setState(e instanceof ApiError && e.code === 'NOT_ENROLLED' ? 'locked' : e instanceof ApiError && e.status === 404 ? 'not-found' : 'error'));
  }, [courseId, lessonId, loadTree]);

  const progress = useCallback(async (body: { position_seconds?: number; completed?: boolean }) => {
    if (!l) return;
    try {
      const r = await api<{ completed: boolean }>(`/courses/${l.course_id}/lessons/${l.id}/progress`, { method: 'PUT', body });
      if (r.completed && !l.completed) {
        setL((x) => (x ? { ...x, completed: true } : x));
        void loadTree();
      }
    } catch {
      /* lưu tiến độ lỗi: thử lại ở lần sau */
    }
  }, [l, loadTree]);

  const next = async () => {
    if (!l) return;
    // Bài đọc: bấm "Bài tiếp theo" tức là đã đọc xong.
    if (l.type === 'READING' && !l.completed) await progress({ completed: true });
    if (l.next_id) router.push(`/khoa-hoc/${l.course_id}/bai/${l.next_id}/`);
    else router.push(`/khoa-hoc/${l.course_id}/`);
  };

  const check = async () => {
    if (!l) return;
    setBusy(true);
    try {
      const r = await api<Result>(`/courses/${l.course_id}/lessons/${l.id}/check`, { method: 'POST', body: { answers } });
      setResult(r);
      void loadTree();
    } catch {
      showActionError();
    } finally {
      setBusy(false);
    }
  };

  if (state === 'locked') {
    return (
      <div className={s.page}>
        <Link href={`/khoa-hoc/${courseId}/`} className={s.back}>← Quay lại khóa học</Link>
        <p className={s.locked}>Bạn cần đăng ký khóa học để xem bài này. <Link href={`/khoa-hoc/${courseId}/`}>Đăng ký ngay →</Link></p>
      </div>
    );
  }
  if (state !== 'ok' || !l || !tree) return <StateInner kind={state === 'ok' ? 'loading' : state} />;

  const res = (id: string) => result?.results.find((x) => x.id === id);
  const keyText = (k: Result['results'][number]['answer_key']) => (k ? (k.accept ?? (k.choice ? [k.choice] : k.choices ?? [])).join(' / ') : '');

  return (
    <div className={s.page}>
      <Link href={`/khoa-hoc/${l.course_id}/`} className={s.back}>← Quay lại khóa học</Link>
      <div className={s.cols}>
        <aside className={s.list}>
          <h2>Danh sách bài học</h2>
          {tree.chapters.map((ch, i) => {
            const isOpen = open[ch.id] ?? false;
            const done = ch.lessons.filter((x) => x.completed).length;
            return isOpen ? (
              <section key={ch.id} className={s.chOpen}>
                <button type="button" className={s.chTitle} onClick={() => setOpen((o) => ({ ...o, [ch.id]: false }))} aria-expanded>
                  <span>Chương {i + 1} : {ch.title}</span><span>{done}/{ch.lessons.length}</span>
                </button>
                {ch.lessons.map((x, j) => (
                  <Link key={x.id} href={`/khoa-hoc/${l.course_id}/bai/${x.id}/`} className={x.id === l.id ? s.cur : x.completed ? s.done : s.todo} aria-current={x.id === l.id ? 'page' : undefined}>
                    <img src={x.completed && x.id !== l.id ? '/figma/m2/k-done.svg' : '/figma/m2/k-play-circle.svg'} alt="" width={20} height={20} />
                    <span>Bài {j + 1}: {x.title}</span>
                  </Link>
                ))}
              </section>
            ) : (
              <button key={ch.id} type="button" className={s.chClosed} onClick={() => setOpen((o) => ({ ...o, [ch.id]: true }))} aria-expanded={false}>
                <i>&gt;</i><span>Chương {i + 1}: {ch.title}</span><em>^</em>
              </button>
            );
          })}
        </aside>

        <div className={s.main}>
          <div className={s.titleRow}>
            <h1>{l.type === 'FLASHCARD_SET' ? `${l.title}` : l.title}</h1>
            <button type="button" className={s.full} onClick={() => void box.current?.requestFullscreen?.()} aria-label="Toàn màn hình"><img src="/figma/m2/k-full.svg" alt="" width={27} height={27} /></button>
          </div>
          <div ref={box} className={s.content}>
            {l.type === 'VIDEO' && (l.video ? (
              <HlsPlayer className={s.video} src={l.video.hls_url} subtitle={l.subtitle_url ?? null} start={l.position_seconds} onProgress={(sec, ended) => void progress(ended ? { position_seconds: sec, completed: true } : { position_seconds: sec })} />
            ) : <div className={s.placeholder}>Video đang được chuẩn bị. Vui lòng quay lại sau.</div>)}
            {l.type === 'VIDEO' && l.description && <p className={s.desc}>{l.description}</p>}

            {l.type === 'READING' && (
              <article className={s.reading}>
                {l.reading_minutes ? <p className={s.meta}>{l.reading_minutes} phút đọc</p> : null}
                <div className={s.html} dangerouslySetInnerHTML={{ __html: l.body_html ?? '' }} />
              </article>
            )}

            {l.type === 'EXERCISE' && (
              <div className={s.exercise}>
                {result && <p className={s.score}>Bạn làm đúng {result.correct}/{result.total} câu.</p>}
                {l.questions?.map((q, i) => {
                  const r = res(q.id);
                  if (q.type === 'SAMPLE_ANSWER') return <article key={q.id} className={s.sample}><h3>{q.prompt}</h3><div className={s.html} dangerouslySetInnerHTML={{ __html: q.body_html ?? '' }} /></article>;
                  const opts = CHOICES[q.type] ?? q.options ?? [];
                  const val = answers[q.id];
                  return (
                    <div key={q.id} className={`${s.q} ${r ? (r.correct ? s.qOk : s.qBad) : ''}`}>
                      {q.instructions && <p className={s.instr}>{q.instructions}</p>}
                      <p className={s.prompt}><b>{i + 1}.</b> {q.prompt}</p>
                      {q.type === 'MCQ_MULTI' ? (
                        <div className={s.opts}>{opts.map((o) => { const v = o.split(/[.\s]/)[0]; const on = Array.isArray(val) && val.includes(v); return <label key={o}><input type="checkbox" checked={on} disabled={!!result} onChange={() => setAnswers((a) => { const cur = Array.isArray(a[q.id]) ? (a[q.id] as string[]) : []; return { ...a, [q.id]: on ? cur.filter((x) => x !== v) : [...cur, v] }; })} />{o}</label>; })}</div>
                      ) : opts.length ? (
                        <div className={s.opts}>{opts.map((o) => { const v = CHOICES[q.type] ? o : o.split(/[.\s]/)[0]; return <label key={o}><input type="radio" name={q.id} checked={val === v} disabled={!!result} onChange={() => setAnswers((a) => ({ ...a, [q.id]: v }))} />{o}</label>; })}</div>
                      ) : (
                        <input className={s.input} value={typeof val === 'string' ? val : ''} disabled={!!result} onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value.slice(0, 200) }))} placeholder="Nhập đáp án" aria-label={`Đáp án câu ${i + 1}`} />
                      )}
                      {r && <p className={s.feedback}>{r.correct ? '✓ Chính xác.' : `✗ Đáp án: ${keyText(r.answer_key)}`}{r.explanation ? ` · ${r.explanation}` : ''}</p>}
                    </div>
                  );
                })}
                {!result
                  ? <button type="button" className={s.submit} onClick={() => void check()} disabled={busy}>Nộp bài</button>
                  : <button type="button" className={s.retry} onClick={() => { setResult(null); setAnswers({}); }}>Làm lại</button>}
              </div>
            )}

            {l.type === 'FLASHCARD_SET' && l.cards && <Flashcards cards={l.cards} onReviewed={() => void loadTree()} />}

            {l.attachments.length > 0 && (
              <ul className={s.files}>
                {l.attachments.map((f) => <li key={f.id}><a href={f.url ?? '#'} target="_blank" rel="noopener noreferrer">📎 {f.name ?? 'Tệp đính kèm'}</a> <span>{fileSize(f.size)}</span></li>)}
              </ul>
            )}
          </div>
          <div className={s.nav}>
            <button type="button" className={s.nextBtn} onClick={() => void next()}>{l.next_id ? 'Bài tiếp theo' : 'Hoàn thành khóa học'}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
