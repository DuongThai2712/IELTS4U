'use client';
/* eslint-disable @next/next/no-img-element */
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { showActionError } from '@/components/GlobalToasts';
import { Toast } from '@/components/Toast';
import { api, apiUpload, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fileSize, vnDay, vnTime, type ContentDetail } from '@/lib/content';
import {
  CHOICE, checks, DURATION, emptyGroup, emptyPart, FIXED_OPTIONS, keyText, OPTIONS_TYPES, PART_NAME, parseKey, QTYPES, questions, renumber, SKILLS, SOURCES, hasKey,
  type Group, type Part, type QType, type SC, type Section, type Skill,
} from './structured';
import s from './ExamComposer.module.css';

/** SCR38 · Soạn đề có cấu trúc (2004:372). Dùng cho đề của Contributor trong hàng chờ, hoặc đề Moderator/Admin tự soạn. */
export function ExamComposer({ initial }: { initial: ContentDetail | null }) {
  const router = useRouter();
  const { me } = useAuth();
  const admin = me?.role === 'ADMIN';
  const [doc, setDoc] = useState<ContentDetail | null>(initial);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [sc, setSc] = useState<SC>(() => renumber((initial?.structured_content as SC | null) ?? { source: 'CAMBRIDGE_IELTS', sections: [] }));
  const [skill, setSkill] = useState<Skill>(sc.sections[0]?.skill ?? 'READING');
  const [partIdx, setPartIdx] = useState(0);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [fileIdx, setFileIdx] = useState(0);
  const [page, setPage] = useState(1);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const audioInput = useRef<HTMLInputElement>(null);

  const type = (doc?.type === 'QUESTION' ? 'QUESTION' : 'EXAM') as 'EXAM' | 'QUESTION';
  const own = !doc || doc.author?.id === me?.id;
  const result = useMemo(() => checks(type, sc), [type, sc]);
  const allOk = result.every((c) => c.ok);
  const section = sc.sections.find((x) => x.skill === skill) ?? null;
  const part = section?.parts[partIdx] ?? null;
  const files = doc?.attachments ?? [];
  const file = files[fileIdx] ?? null;
  const editable = !doc || ['DRAFT', 'PENDING', 'REJECTED'].includes(doc.status);

  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(''), 3000);
  };

  // Xem trước tệp gốc (URL ký 5 phút).
  useEffect(() => {
    if (!file) return setFileUrl(null);
    let alive = true;
    api<{ url: string }>(`/files/${file.id}/url`).then((r) => alive && setFileUrl(r.url)).catch(() => alive && setFileUrl(null));
    return () => {
      alive = false;
    };
  }, [file]);

  // ───── cập nhật cấu trúc ─────
  const update = (fn: (d: SC) => SC) => setSc((cur) => renumber(fn(structuredClone(cur))));
  const updSection = (fn: (x: Section) => void) => update((d) => {
    const x = d.sections.find((y) => y.skill === skill);
    if (x) fn(x);
    return d;
  });
  const updPart = (fn: (p: Part) => void) => updSection((x) => fn(x.parts[partIdx]));
  const updGroup = (gi: number, fn: (g: Group) => void) => updPart((p) => fn(p.groups[gi]));

  const pickSkill = (k: Skill) => {
    setSkill(k);
    setPartIdx(0);
    if (!sc.sections.some((x) => x.skill === k)) {
      const order = SKILLS.map(([x]) => x);
      update((d) => ({ ...d, sections: [...d.sections, { skill: k, duration_minutes: DURATION[k], parts: [emptyPart(k, 1)] }].sort((a, b) => order.indexOf(a.skill) - order.indexOf(b.skill)) }));
    }
  };

  const addPart = () => {
    if (!section || section.parts.length >= 6) return;
    updSection((x) => x.parts.push(emptyPart(skill, x.parts.length + 1)));
    setPartIdx(section.parts.length);
  };

  const removePart = () => {
    if (!section) return;
    if (section.parts.length === 1) update((d) => ({ ...d, sections: d.sections.filter((x) => x.skill !== skill) }));
    else updSection((x) => x.parts.splice(partIdx, 1));
    setPartIdx(0);
  };

  // ───── lưu / gửi ─────
  const save = async (): Promise<ContentDetail | null> => {
    try {
      let d = doc;
      if (!d) {
        if (!title.trim()) {
          flash('Vui lòng nhập tiêu đề đề thi');
          return null;
        }
        const skills = sc.sections.map((x) => x.skill);
        d = await api<ContentDetail>('/contributions', { method: 'POST', body: { type: 'EXAM', title: title.trim(), skills: skills.length ? skills : ['READING'], copyright_confirmed: true } });
        setDoc(d);
        router.replace(`/quan-tri/noi-dung/soan-de/${d.id}/`);
      }
      if (sc.sections.length) d = await api<ContentDetail>(`/mod/contents/${d.id}/structured`, { method: 'PUT', body: { structured_content: sc } });
      setDoc(d);
      return d;
    } catch (e) {
      if (e instanceof ApiError && e.status === 400) flash(Object.values(e.fields)[0] ?? e.message);
      else if (e instanceof ApiError) flash(e.message);
      else showActionError();
      return null;
    }
  };

  const saveDraft = async () => {
    setBusy(true);
    if (await save()) flash('✓  Đã lưu nháp');
    setBusy(false);
  };

  /** Moderator: "Gửi Admin duyệt". Admin: "Xuất bản". */
  const send = async () => {
    if (!allOk) return;
    setBusy(true);
    const d = await save();
    if (!d) return setBusy(false);
    try {
      if (d.author?.id === me?.id || !doc) {
        // Đề tự soạn: gửi duyệt (Admin gửi = xuất bản ngay; Moderator gửi → Admin duyệt).
        if (d.status !== 'PENDING') await api(`/contributions/${d.id}/submit`, { method: 'POST', body: { copyright_confirmed: true } });
      } else if (admin) {
        await api(`/mod/contents/${d.id}/approve`, { method: 'POST', body: {} });
      } else {
        await api(`/mod/contents/${d.id}/escalate`, { method: 'POST' });
      }
      router.push(own ? '/quan-tri/noi-dung/thu-vien/' : '/quan-tri/noi-dung/hang-cho/');
    } catch (e) {
      flash(e instanceof ApiError ? e.message : 'Đã xảy ra lỗi. Vui lòng thử lại.');
      setBusy(false);
    }
  };

  // ───── AI phân giải tệp ─────
  const parse = async () => {
    let d = doc;
    if (!d) d = await save();
    if (!d) return;
    if (!d.attachments.length) return flash('Hãy tải tệp đề (PDF, DOCX hoặc ảnh) lên trước');
    setParsing(true);
    try {
      await api(`/mod/contents/${d.id}/ai-parse`, { method: 'POST' });
      for (let i = 0; i < 90; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        const st = await api<{ status: string; structured_content: SC | null; summary: string | null; error: string | null }>(`/mod/contents/${d.id}/ai-parse`);
        if (st.status === 'DONE' && st.structured_content) {
          const next = renumber(st.structured_content);
          setSc(next);
          setSkill(next.sections[0]?.skill ?? 'READING');
          setPartIdx(0);
          setAiSummary(st.summary ?? 'AI đã phân giải tệp.');
          return;
        }
        if (st.status === 'FAILED') return flash(st.error ?? 'Không phân giải được tệp');
      }
      flash('AI đang bận. Vui lòng thử lại sau ít phút.');
    } catch (e) {
      flash(e instanceof ApiError ? e.message : 'Không phân giải được tệp');
    } finally {
      setParsing(false);
    }
  };

  const uploadSource = async (f: File) => {
    let d = doc ?? (await save());
    if (!d) return;
    setUploading(true);
    try {
      const up = await apiUpload('contribution', f, f.name);
      d = await api<ContentDetail>(`/contributions/${d.id}`, { method: 'PATCH', body: { attachment_upload_ids: [...d.attachments.map((a) => a.id), up.upload_id] }, headers: { 'If-Match': String(d.version) } });
      setDoc(d);
      setFileIdx(d.attachments.length - 1);
    } catch (e) {
      flash(e instanceof ApiError ? e.message : 'Không tải được tệp');
    } finally {
      setUploading(false);
    }
  };

  const uploadAudio = async (f: File) => {
    setUploading(true);
    try {
      const up = await apiUpload('contribution', f, f.name);
      updSection((x) => { x.audio_upload_id = up.upload_id; });
    } catch (e) {
      flash(e instanceof ApiError ? e.message : 'Không tải được tệp audio');
    } finally {
      setUploading(false);
    }
  };

  const total = section ? questions(section).length : 0;
  const partStatus = (p: Part) => {
    const qs = p.groups.flatMap((g) => g.questions);
    const miss = qs.filter((q) => !hasKey(q.answer_key)).length;
    return skill === 'WRITING' || skill === 'SPEAKING' ? null : miss ? `Thiếu ${miss} đáp án` : qs.length ? 'Đủ đáp án' : null;
  };
  const range = (p: Part) => {
    const qs = p.groups.flatMap((g) => g.questions);
    return qs.length ? `${qs[0].number}${qs.length > 1 ? `–${qs[qs.length - 1].number}` : ""} · ${qs.length} câu` : "0 câu";
  };
  const author = doc?.author?.name;

  return (
    <div className={s.page}>
      <p className={s.crumb}>Nội dung / {doc && !own ? 'Hàng chờ duyệt / ' : ''}{doc ? `${doc.title} / ` : ''}Soạn đề có cấu trúc</p>
      <div className={s.head}>
        <div className={s.intro}>
          <h1>Soạn đề có cấu trúc</h1>
          {doc ? (
            <p>{author ? `Người đóng góp: ${author} · ` : ''}{doc.submitted_at ? `Gửi ${vnDay(doc.submitted_at)} ${vnTime(doc.submitted_at)} · ` : ''}Chuyển tệp đính kèm thành đề làm bài được, có đáp án để chấm tự động.</p>
          ) : (
            <input className={s.titleInput} value={title} onChange={(e) => setTitle(e.target.value.slice(0, 120))} placeholder="Tiêu đề đề thi, ví dụ: Cambridge IELTS 18 – Test 2" aria-label="Tiêu đề đề thi" />
          )}
        </div>
        <div className={s.actions}>
          <button type="button" className={s.secondary} onClick={() => void parse()} disabled={parsing || busy || !editable} aria-busy={parsing}>{parsing ? 'Đang phân giải…' : '✦ Phân giải bằng AI'}</button>
          <button type="button" className={s.secondary} onClick={() => void saveDraft()} disabled={busy || !editable}>Lưu nháp</button>
          <button type="button" className={s.primary} onClick={() => void send()} disabled={!allOk || busy || !editable || !!doc?.escalated} title={allOk ? undefined : 'Cần đạt mọi mục ở “Kiểm tra trước khi duyệt”'}>
            {admin ? 'Xuất bản' : doc?.escalated ? 'Đã gửi Admin duyệt' : 'Gửi Admin duyệt'}
          </button>
        </div>
      </div>

      {aiSummary && (
        <div className={s.ai}>
          <span>AI</span>
          <p>{file ? `AI đã phân giải tệp “${file.name}”: ` : ''}{aiSummary} — hãy kiểm tra trước khi duyệt. Kết quả AI không bao giờ tự xuất bản.</p>
        </div>
      )}

      <div className={s.cols}>
        {/* Cấu trúc đề */}
        <aside className={s.tree}>
          <h2>Cấu trúc đề</h2>
          <div className={s.skills}>
            {SKILLS.map(([k, l]) => (
              <button key={k} type="button" className={skill === k ? s.skillOn : s.skill} onClick={() => pickSkill(k)} aria-pressed={skill === k} disabled={!editable && !sc.sections.some((x) => x.skill === k)}>{l}</button>
            ))}
          </div>
          {section?.parts.map((p, i) => {
            const st = partStatus(p);
            return (
              <button key={i} type="button" className={i === partIdx ? s.partOn : s.part} onClick={() => setPartIdx(i)}>
                <span><b>{PART_NAME[skill]} {i + 1}</b><i>{range(p)}</i></span>
                {st && <em className={st === 'Đủ đáp án' ? s.full : s.missing}>{st}</em>}
              </button>
            );
          })}
          {section && editable && section.parts.length < 6 && <button type="button" className={s.link} onClick={addPart}>+ Thêm {PART_NAME[skill].toLowerCase()}</button>}
          {section && (
            <div className={s.summary}>
              <label>Thời lượng: <input type="number" min={1} max={180} value={section.duration_minutes ?? DURATION[skill]} onChange={(e) => updSection((x) => { x.duration_minutes = Number(e.target.value) || null; })} disabled={!editable} /> phút</label>
              {(skill === 'LISTENING' || skill === 'READING') && <p>Tổng: {total}/40 câu</p>}
              <label>Nguồn đề: <select value={sc.source ?? ''} onChange={(e) => update((d) => ({ ...d, source: e.target.value || null }))} disabled={!editable}>{SOURCES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            </div>
          )}
        </aside>

        {/* Nội dung part */}
        <section className={s.editor}>
          {!section || !part ? (
            <p className={s.blank}>Chọn kỹ năng ở “Cấu trúc đề” để bắt đầu soạn, hoặc bấm “✦ Phân giải bằng AI” để AI đọc tệp gốc.</p>
          ) : (
            <fieldset disabled={!editable} className={s.fs}>
              <div className={s.edHead}>
                <h2>{PART_NAME[skill]} {partIdx + 1}{total && (skill === 'LISTENING' || skill === 'READING') ? ` · Câu ${range(part).split(' ·')[0]}` : ''}</h2>
                <span className={s.chip}>{SKILLS.find(([k]) => k === skill)?.[1]}</span>
                <button type="button" className={s.danger} onClick={removePart}>Xóa {PART_NAME[skill].toLowerCase()}</button>
              </div>
              <label className={s.field}>
                <span>{skill === 'READING' ? 'Tiêu đề bài đọc' : 'Tiêu đề'}</span>
                <input value={part.title} onChange={(e) => updPart((p) => { p.title = e.target.value.slice(0, 200); })} />
              </label>
              {skill === 'READING' && (
                <label className={s.field}>
                  <span>Nội dung bài đọc (stimulus)</span>
                  <textarea className={s.stim} value={part.stimulus?.passage ?? ''} onChange={(e) => updPart((p) => { p.stimulus = { ...p.stimulus, passage: e.target.value }; })} />
                </label>
              )}
              {skill === 'LISTENING' && (
                <div className={s.field}>
                  <span>Tệp audio của phần Nghe</span>
                  <div className={s.audio}>
                    <b>{section.audio_upload_id ? 'Đã có tệp audio' : 'Chưa có tệp audio'}</b>
                    <input ref={audioInput} type="file" hidden accept=".mp3,audio/mpeg" onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadAudio(f); e.target.value = ''; }} />
                    <button type="button" className={s.small} onClick={() => audioInput.current?.click()} disabled={uploading}>{section.audio_upload_id ? 'Thay tệp' : 'Tải MP3'}</button>
                  </div>
                </div>
              )}
              {skill === 'WRITING' && (
                <label className={s.field}>
                  <span>Đề bài</span>
                  <textarea className={s.stim} value={part.stimulus?.prompt ?? ''} onChange={(e) => updPart((p) => { p.stimulus = { ...p.stimulus, prompt: e.target.value }; })} />
                </label>
              )}
              {skill === 'SPEAKING' && partIdx === 1 && (
                <label className={s.field}>
                  <span>Cue card (chủ đề · mỗi dòng một gợi ý)</span>
                  <textarea className={s.stim} value={[part.stimulus?.cueCard?.topic ?? '', ...(part.stimulus?.cueCard?.points ?? [])].join('\n')} onChange={(e) => {
                    const [topic, ...points] = e.target.value.split('\n');
                    updPart((p) => { p.stimulus = { ...p.stimulus, cueCard: { topic, points: points.slice(0, 8) } }; });
                  }} />
                </label>
              )}

              {part.groups.map((g, gi) => {
                const first = g.questions[0]?.number;
                const last = g.questions[g.questions.length - 1]?.number;
                const opts = FIXED_OPTIONS[g.type] ?? g.options ?? [];
                return (
                  <div key={gi} className={s.group}>
                    <div className={s.gHead}>
                      <b>{first ? `Câu ${first}${last !== first ? `–${last}` : ''}` : 'Nhóm câu'}</b>
                      <select className={s.gType} value={g.type} onChange={(e) => updGroup(gi, (x) => { x.type = e.target.value as QType; })}>
                        {QTYPES[skill].map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                      </select>
                      <span className={s.grow} />
                      <button type="button" className={s.danger} onClick={() => updPart((p) => p.groups.splice(gi, 1))}>Xóa nhóm</button>
                    </div>
                    <label className={s.field}>
                      <span>Yêu cầu đề bài</span>
                      <textarea className={s.instr} value={g.instructions} onChange={(e) => updGroup(gi, (x) => { x.instructions = e.target.value; })} />
                    </label>
                    {OPTIONS_TYPES.includes(g.type) && (
                      <label className={s.field}>
                        <span>Lựa chọn (mỗi dòng một lựa chọn, ví dụ “A. …”)</span>
                        <textarea className={s.instr} value={(g.options ?? []).join('\n')} onChange={(e) => updGroup(gi, (x) => { x.options = e.target.value.split('\n').slice(0, 20); })} />
                      </label>
                    )}
                    {g.questions.length > 0 && (
                      <div className={s.qHead}><span className={s.cN}>Câu</span><span className={s.cP}>Nội dung câu hỏi</span>{skill !== 'SPEAKING' && <span className={s.cA}>{CHOICE.includes(g.type) || g.type === 'MCQ_MULTI' ? 'Đáp án' : 'Đáp án (dùng | cho biến thể)'}</span>}{skill !== 'SPEAKING' && <span className={s.cC}>AI tin cậy</span>}</div>
                    )}
                    {g.questions.map((q, qi) => {
                      const missing = skill !== 'SPEAKING' && !hasKey(q.answer_key);
                      const conf = q.ai_confidence;
                      return (
                        <div key={qi} className={`${s.q} ${missing ? s.qBad : ''}`}>
                          <span className={s.cN}>{q.number}</span>
                          <input className={s.cP} value={q.prompt ?? ''} onChange={(e) => updGroup(gi, (x) => { x.questions[qi].prompt = e.target.value; })} aria-label={`Nội dung câu ${q.number}`} />
                          {skill !== 'SPEAKING' && (
                            CHOICE.includes(g.type) && opts.length ? (
                              <select className={`${s.cA} ${s.ans} ${missing ? s.ansBad : ''}`} value={q.answer_key?.choice ?? ''} onChange={(e) => updGroup(gi, (x) => { x.questions[qi].answer_key = parseKey(g.type, e.target.value); x.questions[qi].ai_confidence = null; })} aria-label={`Đáp án câu ${q.number}`}>
                                <option value="">Chưa có đáp án</option>
                                {opts.map((o) => { const v = g.type === 'TFNG' || g.type === 'YNNG' ? o : o.split(/[.\s]/)[0]; return <option key={o} value={v}>{o}</option>; })}
                              </select>
                            ) : (
                              <input className={`${s.cA} ${s.ans} ${missing ? s.ansBad : ''}`} defaultValue={keyText(g.type, q.answer_key)} placeholder="Chưa có đáp án" onBlur={(e) => updGroup(gi, (x) => { x.questions[qi].answer_key = parseKey(g.type, e.target.value); x.questions[qi].ai_confidence = null; })} aria-label={`Đáp án câu ${q.number}`} />
                            )
                          )}
                          {skill !== 'SPEAKING' && (
                            <span className={s.cC}>
                              {conf != null && <em className={conf >= 0.8 ? s.confOk : s.confLow}>{Math.round(conf * 100)}%{conf < 0.8 ? ' · kiểm tra' : ''}</em>}
                            </span>
                          )}
                          <button type="button" className={s.qDel} onClick={() => updGroup(gi, (x) => x.questions.splice(qi, 1))} aria-label={`Xóa câu ${q.number}`}>×</button>
                        </div>
                      );
                    })}
                    {skill !== 'WRITING' && <button type="button" className={s.link} onClick={() => updGroup(gi, (x) => x.questions.push({ number: 0, prompt: '', answer_key: null }))}>+ Thêm câu</button>}
                  </div>
                );
              })}
              {skill !== 'WRITING' && <button type="button" className={s.addGroup} onClick={() => updPart((p) => p.groups.push(emptyGroup(skill)))}>+ Thêm nhóm câu hỏi</button>}
            </fieldset>
          )}
        </section>

        {/* Tệp gốc + kiểm tra */}
        <aside className={s.right}>
          <section className={s.box}>
            <h2>Tệp gốc</h2>
            {file ? (
              <div className={s.src}>
                <span className={s.kind}>{file.mime === 'application/pdf' ? 'PDF' : file.mime.includes('word') ? 'DOCX' : file.mime.startsWith('image/') ? 'ẢNH' : 'MP3'}</span>
                <div><b>{file.name}</b><i>{fileSize(file.size)}{files.length > 1 ? ` · tệp ${fileIdx + 1}/${files.length}` : ''}</i></div>
              </div>
            ) : <p className={s.muted}>Chưa có tệp gốc.</p>}
            <div className={s.viewer}>
              {file && fileUrl && file.mime === 'application/pdf' && <iframe key={`${fileUrl}#${page}`} src={`${fileUrl}#page=${page}`} title={`Xem trước ${file.name}`} />}
              {file && fileUrl && file.mime.startsWith('image/') && <img src={fileUrl} alt={file.name ?? ''} />}
              {file && fileUrl && file.mime.startsWith('audio/') && <audio controls src={fileUrl} />}
              {(!file || !fileUrl || file.mime.includes('word')) && <span>{file ? (file.mime.includes('word') ? 'Tệp DOCX: dùng “Phân giải bằng AI” để đọc nội dung' : 'Đang tải…') : 'Tải tệp đề để xem trước'}</span>}
            </div>
            <div className={s.pages}>
              {file?.mime === 'application/pdf' ? (
                <>
                  <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))}>‹ Trang trước</button>
                  <span>Trang {page}</span>
                  <button type="button" onClick={() => setPage((p) => p + 1)}>Trang sau ›</button>
                </>
              ) : files.length > 1 ? (
                <>
                  <button type="button" onClick={() => setFileIdx((i) => Math.max(0, i - 1))}>‹ Tệp trước</button>
                  <button type="button" onClick={() => setFileIdx((i) => Math.min(files.length - 1, i + 1))}>Tệp sau ›</button>
                </>
              ) : null}
            </div>
            {files.length > 1 && file?.mime === 'application/pdf' && (
              <div className={s.pages}><button type="button" onClick={() => { setFileIdx((i) => (i + 1) % files.length); setPage(1); }}>Đổi tệp ({fileIdx + 1}/{files.length}) ›</button></div>
            )}
            {editable && own && (
              <>
                <input ref={fileInput} type="file" hidden accept=".pdf,.docx,.png,.jpg,.jpeg,.mp3" onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadSource(f); e.target.value = ''; }} />
                <button type="button" className={s.small} onClick={() => fileInput.current?.click()} disabled={uploading}>{uploading ? 'Đang tải…' : '+ Tải tệp đề'}</button>
              </>
            )}
          </section>
          <section className={s.box}>
            <h2>Kiểm tra trước khi duyệt</h2>
            <ul className={s.checks}>
              {result.map((c) => <li key={c.key}><i className={c.ok ? s.ok : s.warn}>{c.ok ? '✓' : '!'}</i>{c.label}</li>)}
            </ul>
            <p className={s.muted}>Nút “{admin ? 'Xuất bản' : 'Gửi Admin duyệt'}” chỉ bật khi mọi mục đều đạt. Đề do Moderator soạn phải được Admin duyệt; Admin soạn thì nút là “Xuất bản”.</p>
          </section>
        </aside>
      </div>
      {toast && <Toast style={{ position: 'fixed', left: '50%', bottom: 43, transform: 'translateX(-50%)' }}>{toast}</Toast>}
    </div>
  );
}
