'use client';
/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { showActionError } from '@/components/GlobalToasts';
import { Toast } from '@/components/Toast';
import { api, apiUpload, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { COURSE_STATUS_LABEL, LESSON_LABEL, LEVEL_LABEL, SKILL_LABEL, type Level, type LessonType, type SkillCode } from '@/lib/content';
import { LessonPanel } from './LessonPanel';
import { lessonMinutes, span, type ChapterNode, type CourseDetail } from './types';
import s from './CourseEditor.module.css';

const LEVELS: Level[] = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'];
const SKILLS: SkillCode[] = ['LISTENING', 'SPEAKING', 'READING', 'WRITING'];
const TAG: Record<LessonType, string> = { VIDEO: s.tVideo, READING: s.tReading, EXERCISE: s.tExercise, FLASHCARD_SET: s.tCard };

/**
 * SCR40 · Soạn khóa học (2008:379) + bài Video (40a 2029:2400) / Bài đọc (40b 2029:2673) / Bài tập (40c 2029:2946) / Flashcard (SCR40).
 * Admin: "Xuất bản". Moderator, Contributor: "Gửi duyệt". Khóa đã xuất bản: Admin sửa trực tiếp; người khác sửa qua bản sửa.
 * `base`: đường dẫn trình soạn (khu quản trị hoặc "Đóng góp của tôi").
 */
export function CourseEditor({ initial, base, listHref }: { initial: CourseDetail; base: string; listHref: string }) {
  const router = useRouter();
  const { me } = useAuth();
  const admin = me?.role === 'ADMIN';
  const [c, setC] = useState(initial);
  const [title, setTitle] = useState(initial.title);
  const [short, setShort] = useState(initial.short_description ?? '');
  const [level, setLevel] = useState<Level | null>(initial.level);
  const [skills, setSkills] = useState<SkillCode[]>(initial.skills);
  const [points, setPoints] = useState<string[]>(initial.learn_points);
  const [cover, setCover] = useState<string | null>(initial.cover_url);
  const [dirty, setDirty] = useState(false);
  const [sel, setSel] = useState<string | null>(initial.chapters[0]?.lessons[0]?.id ?? null);
  const [open, setOpen] = useState<Record<string, boolean>>(() => ({ [initial.chapters[0]?.id ?? '']: true }));
  const [renaming, setRenaming] = useState<string | null>(null);
  const [rename, setRename] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [drag, setDrag] = useState<{ kind: 'lesson' | 'chapter'; id: string } | null>(null);
  const saveLesson = useRef<(() => Promise<boolean>) | null>(null);
  const coverInput = useRef<HTMLInputElement>(null);

  const editable = c.status === 'DRAFT' || c.status === 'REJECTED' || (c.status === 'PUBLISHED' && admin);
  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(''), 3500);
  };

  const reload = useCallback(async () => {
    const d = await api<CourseDetail>(`/mod/courses/${c.id}`);
    setC(d);
    return d;
  }, [c.id]);

  // Video đang chuyển mã: cập nhật % mỗi 4 giây.
  const processing = c.chapters.some((ch) => ch.lessons.some((l) => l.video && (l.video.status === 'PROCESSING' || l.video.status === 'UPLOADING')));
  useEffect(() => {
    if (!processing) return;
    const t = setInterval(() => void reload().catch(() => undefined), 4000);
    return () => clearInterval(t);
  }, [processing, reload]);

  const info = () => ({ title: title.trim(), short_description: short.trim() || null, level, skills, learn_points: points.map((p) => p.trim()).filter(Boolean) });

  const saveInfo = async (): Promise<boolean> => {
    if (!editable) return true;
    if (!title.trim()) {
      setErrors({ title: 'Vui lòng nhập tiêu đề' });
      return false;
    }
    try {
      setC(await api<CourseDetail>(`/mod/courses/${c.id}`, { method: 'PATCH', body: info() }));
      setDirty(false);
      setErrors({});
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.status === 400) setErrors(e.fields);
      else flash(e instanceof ApiError ? e.message : 'Không lưu được khóa học');
      return false;
    }
  };

  const saveAll = async () => {
    setBusy(true);
    const ok = (await saveInfo()) && (saveLesson.current ? await saveLesson.current() : true);
    setBusy(false);
    if (ok) flash('✓  Đã lưu nháp');
    return ok;
  };

  const lifecycle = async (action: 'publish' | 'submit' | 'withdraw' | 'revise') => {
    if (action !== 'withdraw' && action !== 'revise' && !(await saveAll())) return;
    setBusy(true);
    try {
      const d = await api<CourseDetail>(`/mod/courses/${c.id}/${action}`, { method: 'POST' });
      if (action === 'revise') return router.push(`${base}${d.id}/`);
      if (d.id !== c.id) return router.push(`${base}${d.id}/`);
      setC(d);
      flash(action === 'publish' ? '✓  Đã xuất bản khóa học' : action === 'submit' ? '✓  Đã gửi duyệt' : '✓  Đã rút về nháp');
    } catch (e) {
      if (e instanceof ApiError && e.status === 400) {
        setErrors(e.fields);
        flash(Object.values(e.fields)[0] ?? e.message);
      } else flash(e instanceof ApiError ? e.message : 'Đã xảy ra lỗi. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  };

  const uploadCover = async (f: File) => {
    try {
      const up = await apiUpload('cover', f, f.name);
      const d = await api<CourseDetail>(`/mod/courses/${c.id}`, { method: 'PATCH', body: { cover_upload_id: up.upload_id } });
      setC(d);
      setCover(d.cover_url);
    } catch (e) {
      flash(e instanceof ApiError ? e.message : 'Không tải được ảnh bìa');
    }
  };

  // ───── Chương & bài ─────
  const addChapter = async () => {
    try {
      const ch = await api<ChapterNode>(`/mod/courses/${c.id}/chapters`, { method: 'POST', body: { title: `Chương ${c.chapters.length + 1}` } });
      await reload();
      setOpen((o) => ({ ...o, [ch.id]: true }));
      setRenaming(ch.id);
      setRename(ch.title);
    } catch (e) {
      flash(e instanceof ApiError ? e.message : 'Không thêm được chương');
    }
  };

  const saveRename = async (ch: ChapterNode) => {
    setRenaming(null);
    if (!rename.trim() || rename.trim() === ch.title) return;
    try {
      await api(`/mod/chapters/${ch.id}`, { method: 'PATCH', body: { title: rename.trim() } });
      await reload();
    } catch {
      showActionError();
    }
  };

  const deleteChapter = async (ch: ChapterNode) => {
    if (!window.confirm(`Xóa “${ch.title}” cùng ${ch.lessons.length} bài học bên trong?`)) return;
    try {
      await api(`/mod/chapters/${ch.id}`, { method: 'DELETE' });
      if (ch.lessons.some((l) => l.id === sel)) setSel(null);
      await reload();
    } catch (e) {
      flash(e instanceof ApiError ? e.message : 'Không xóa được chương');
    }
  };

  const addLesson = async (ch: ChapterNode) => {
    if (saveLesson.current && !(await saveLesson.current())) return;
    try {
      const l = await api<{ id: string }>(`/mod/chapters/${ch.id}/lessons`, { method: 'POST', body: { type: 'VIDEO', title: `Bài ${ch.lessons.length + 1}` } });
      await reload();
      setSel(l.id);
    } catch (e) {
      flash(e instanceof ApiError ? e.message : 'Không thêm được bài học');
    }
  };

  const pick = async (id: string) => {
    if (id === sel) return;
    if (saveLesson.current && !(await saveLesson.current())) return;
    setSel(id);
  };

  /** Kéo thả: bài trong/giữa các chương, chương với nhau. */
  const drop = async (target: { chapter: string; before?: string }) => {
    if (!drag || !editable) return;
    const tree = c.chapters.map((ch) => ({ id: ch.id, lessons: ch.lessons.map((l) => l.id) }));
    if (drag.kind === 'lesson') {
      for (const ch of tree) ch.lessons = ch.lessons.filter((x) => x !== drag.id);
      const dest = tree.find((ch) => ch.id === target.chapter);
      if (!dest) return;
      const at = target.before ? dest.lessons.indexOf(target.before) : -1;
      dest.lessons.splice(at < 0 ? dest.lessons.length : at, 0, drag.id);
    } else {
      const from = tree.findIndex((ch) => ch.id === drag.id);
      const [moved] = tree.splice(from, 1);
      tree.splice(tree.findIndex((ch) => ch.id === target.chapter), 0, moved);
    }
    setDrag(null);
    try {
      setC(await api<CourseDetail>(`/mod/courses/${c.id}/order`, { method: 'PUT', body: { chapters: tree } }));
    } catch (e) {
      flash(e instanceof ApiError ? e.message : 'Không sắp xếp được');
      void reload();
    }
  };

  const lessonsCount = c.chapters.reduce((n, ch) => n + ch.lessons.length, 0);
  const totalMin = c.chapters.reduce((n, ch) => n + ch.lessons.reduce((m, l) => m + lessonMinutes(l), 0), 0);
  const selPos = (() => {
    for (const [ci, ch] of c.chapters.entries()) {
      const li = ch.lessons.findIndex((l) => l.id === sel);
      if (li >= 0) return { ci: ci + 1, li: li + 1 };
    }
    return null;
  })();
  const meta = (l: ChapterNode['lessons'][number]) => {
    if (l.type === 'VIDEO') {
      if (l.video && l.video.status !== 'READY') return null;
      return l.duration_seconds ? `${Math.floor(l.duration_seconds / 60)}:${String(l.duration_seconds % 60).padStart(2, '0')}` : 'Chưa có video';
    }
    if (l.type === 'READING') return `${l.reading_minutes ?? 0} phút`;
    if (l.type === 'EXERCISE') return `${l.question_count ?? 0} câu`;
    return `${l.card_count ?? 0} thẻ`;
  };
  const statusChip = c.status === 'DRAFT' ? 'Bản nháp' : COURSE_STATUS_LABEL[c.status];

  return (
    <div className={`${s.page} ${base.startsWith('/dong-gop') ? s.learner : ''}`}>
      <p className={s.crumb}><Link href={listHref}>{base.startsWith('/quan-tri') ? 'Nội dung / Khóa học' : 'Đóng góp của tôi'}</Link> / {c.title}{c.revision_of ? ' (bản sửa)' : ''}</p>
      <div className={s.head}>
        <div className={s.intro}>
          <h1>Soạn khóa học</h1>
          <p>Admin: thay đổi có hiệu lực khi bấm Xuất bản. Moderator: nút cuối là “Gửi duyệt”, Admin duyệt. Contributor dùng bản header A, Moderator/Admin duyệt.</p>
        </div>
        <span className={s.status}>{statusChip}</span>
        <div className={s.actions}>
          {c.status === 'PUBLISHED' && !c.revision_of
            ? <Link href={`/khoa-hoc/${c.id}/`} target="_blank" className={s.secondary}>Xem trước</Link>
            : <button type="button" className={s.secondary} disabled title="Xem trước có khi khóa học đã xuất bản">Xem trước</button>}
          <button type="button" className={s.secondary} onClick={() => void saveAll()} disabled={busy || !editable}>Lưu nháp</button>
          {c.status === 'PENDING' ? (
            <button type="button" className={s.primary} onClick={() => void lifecycle(admin ? 'publish' : 'withdraw')} disabled={busy}>{admin ? 'Xuất bản' : 'Rút về nháp'}</button>
          ) : c.status === 'PUBLISHED' && !admin ? (
            <button type="button" className={s.primary} onClick={() => void lifecycle('revise')} disabled={busy}>{c.open_revision_id ? 'Mở bản sửa' : 'Tạo bản sửa'}</button>
          ) : c.status === 'ARCHIVED' ? null : (
            <button type="button" className={s.primary} onClick={() => (c.status === 'PUBLISHED' ? void saveAll().then((ok) => ok && flash('✓\u00a0\u00a0Đã cập nhật khóa học')) : void lifecycle(admin ? 'publish' : 'submit'))} disabled={busy}>{admin ? 'Xuất bản' : 'Gửi duyệt'}</button>
          )}
        </div>
      </div>
      {c.status === 'REJECTED' && c.review && <p className={s.rejected}>Khóa học bị từ chối{c.review.comment ? `: “${c.review.comment}”` : ''}. Hãy sửa rồi gửi duyệt lại.</p>}
      {Object.keys(errors).filter((k) => !['title'].includes(k)).length > 0 && <p className={s.rejected}>{Object.values(errors).join(' · ')}</p>}

      <div className={s.cols}>
        {/* Thông tin khóa học */}
        <fieldset className={s.info} disabled={!editable}>
          <h2>Thông tin khóa học</h2>
          <input ref={coverInput} type="file" hidden accept="image/png,image/jpeg" onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadCover(f); e.target.value = ''; }} />
          <button type="button" className={s.cover} onClick={() => coverInput.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f && editable) void uploadCover(f); }}>
            {cover ? <img src={cover} alt="Ảnh bìa khóa học" /> : (<><i>⇪</i><b>Kéo thả ảnh bìa hoặc chọn từ máy</b><span>JPG, PNG · tỉ lệ 16:9 · tối đa 5 MB</span></>)}
          </button>
          <label className={s.field}><span>Tiêu đề <em>*</em></span>
            <input value={title} onChange={(e) => { setTitle(e.target.value.slice(0, 120)); setDirty(true); }} onBlur={() => dirty && void saveInfo()} aria-invalid={!!errors.title} />
            {errors.title && <small>{errors.title}</small>}
          </label>
          <label className={s.field}><span>Mô tả ngắn</span>
            <textarea value={short} onChange={(e) => { setShort(e.target.value.slice(0, 300)); setDirty(true); }} onBlur={() => dirty && void saveInfo()} />
          </label>
          <div className={s.field}><span>Trình độ <em>*</em></span>
            <div className={s.chips}>
              {LEVELS.map((x) => <button key={x} type="button" className={level === x ? s.chipOn : s.chip} onClick={() => { setLevel(x); setDirty(true); }} aria-pressed={level === x}>{LEVEL_LABEL[x]}</button>)}
            </div>
            {errors.level && <small>{errors.level}</small>}
          </div>
          <div className={s.field}><span>Kỹ năng <em>*</em> (chọn nhiều)</span>
            <div className={s.chips}>
              {SKILLS.map((x) => <button key={x} type="button" className={skills.includes(x) ? s.chipOn : s.chip} onClick={() => { setSkills((cur) => (cur.includes(x) ? cur.filter((y) => y !== x) : [...cur, x])); setDirty(true); }} aria-pressed={skills.includes(x)}>{SKILL_LABEL[x]}</button>)}
            </div>
            {errors.skills && <small>{errors.skills}</small>}
          </div>
          <div className={s.field}><span>Bạn sẽ học được gì?</span>
            <ul className={s.points}>
              {points.map((p, i) => (
                <li key={i}>
                  <span>✓</span>
                  <input value={p} onChange={(e) => { const v = e.target.value.slice(0, 200); setPoints((cur) => cur.map((x, j) => (j === i ? v : x))); setDirty(true); }} onBlur={() => dirty && void saveInfo()} aria-label={`Mục ${i + 1}`} />
                  <button type="button" onClick={() => { setPoints((cur) => cur.filter((_, j) => j !== i)); setDirty(true); }} aria-label="Xóa mục">×</button>
                </li>
              ))}
            </ul>
            {points.length < 12 && <button type="button" className={s.link} onClick={() => setPoints((cur) => [...cur, ''])}>+ Thêm mục</button>}
          </div>
        </fieldset>

        {/* Chương trình học */}
        <section className={s.curr}>
          <div className={s.currHead}><h2>Chương trình học</h2><span>{c.chapters.length} chương · {lessonsCount} bài · {span(totalMin)}</span></div>
          {c.chapters.map((ch, ci) => {
            const mins = ch.lessons.reduce((m, l) => m + lessonMinutes(l), 0);
            const isOpen = open[ch.id] ?? false;
            return (
              <div key={ch.id} className={s.chapter} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void drop({ chapter: ch.id }); }}>
                <div className={s.chHead} draggable={editable} onDragStart={() => setDrag({ kind: 'chapter', id: ch.id })}>
                  <i className={s.grip} aria-hidden="true">⋮⋮</i>
                  <button type="button" className={s.caret} onClick={() => setOpen((o) => ({ ...o, [ch.id]: !isOpen }))} aria-expanded={isOpen} aria-label={isOpen ? 'Thu gọn chương' : 'Mở chương'}>{isOpen ? '▾' : '▸'}</button>
                  {renaming === ch.id
                    ? <input className={s.rename} value={rename} autoFocus onChange={(e) => setRename(e.target.value.slice(0, 200))} onBlur={() => void saveRename(ch)} onKeyDown={(e) => e.key === 'Enter' && void saveRename(ch)} aria-label="Tên chương" />
                    : <b onClick={() => setOpen((o) => ({ ...o, [ch.id]: !isOpen }))}>Chương {ci + 1}: {ch.title}</b>}
                  <span>{ch.lessons.length} bài · {span(mins)}</span>
                  {editable && <button type="button" className={s.sua} onClick={() => { setRenaming(ch.id); setRename(ch.title); }}>Sửa</button>}
                  {editable && <button type="button" className={s.xoa} onClick={() => void deleteChapter(ch)}>Xóa</button>}
                </div>
                {isOpen && (
                  <>
                    {ch.lessons.map((l, li) => {
                      const m = meta(l);
                      return (
                        <div key={l.id} className={l.id === sel ? s.lessonOn : s.lesson} draggable={editable} onDragStart={(e) => { e.stopPropagation(); setDrag({ kind: 'lesson', id: l.id }); }}
                          onDrop={(e) => { e.preventDefault(); e.stopPropagation(); void drop({ chapter: ch.id, before: l.id }); }} onClick={() => void pick(l.id)}
                          role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && void pick(l.id)}>
                          <i className={s.grip} aria-hidden="true">⋮⋮</i>
                          <span className={`${s.tag} ${TAG[l.type]}`}>{LESSON_LABEL[l.type]}</span>
                          <span className={s.lTitle}>Bài {li + 1}: {l.title}</span>
                          {l.type === 'VIDEO' && l.video && l.video.status !== 'READY' && (
                            <span className={l.video.status === 'FAILED' ? s.vFail : s.vProc}>{l.video.status === 'FAILED' ? 'Chuyển mã lỗi' : l.video.status === 'UPLOADING' ? 'Đang tải lên' : `Đang chuyển mã ${l.video.progress}%`}</span>
                          )}
                          {m && <span className={s.lMeta}>{m}</span>}
                        </div>
                      );
                    })}
                    {editable && <button type="button" className={s.link} onClick={() => void addLesson(ch)}>+ Thêm bài học</button>}
                  </>
                )}
              </div>
            );
          })}
          {editable && <button type="button" className={s.addChapter} onClick={() => void addChapter()}>+ Thêm chương</button>}
        </section>

        {/* Soạn bài học */}
        <div className={s.right}>
          {sel && selPos ? (
            <LessonPanel key={sel} lessonId={sel} pos={selPos} editable={editable} canLibrary={me?.role === 'MODERATOR' || admin} onChanged={() => void reload()} registerSave={(fn) => { saveLesson.current = fn; }} onToast={flash} />
          ) : (
            <section className={s.empty}><h2>Soạn bài học</h2><p>{lessonsCount ? 'Chọn một bài trong “Chương trình học” để soạn.' : 'Thêm chương rồi “+ Thêm bài học” để bắt đầu.'}</p></section>
          )}
        </div>
      </div>
      {toast && <Toast style={{ position: 'fixed', left: '50%', bottom: 43, transform: 'translateX(-50%)' }}>{toast}</Toast>}
    </div>
  );
}
