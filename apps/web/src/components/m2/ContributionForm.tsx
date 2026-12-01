'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { showActionError } from '@/components/GlobalToasts';
import { DeleteContentDialog } from './DeleteContentDialog';
import { Toast } from '@/components/Toast';
import { api, apiUpload, ApiError } from '@/lib/api';
import { fileSize, SKILL_LABEL, STATUS_LABEL, TYPE_LABEL, vnDay, type ContentDetail, type ContentType, type SkillCode } from '@/lib/content';
import s from './ContributionForm.module.css';

/* eslint-disable @next/next/no-img-element */
const TYPES: ContentType[] = ['EXAM', 'QUESTION', 'POST', 'SAMPLE_ANSWER'];
const SKILLS: SkillCode[] = ['LISTENING', 'SPEAKING', 'READING', 'WRITING'];
const ACCEPT = '.pdf,.docx,.mp3,.png,.jpg,.jpeg,application/pdf,audio/mpeg,image/png,image/jpeg,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const MAX = 20 * 1048576;

interface FileItem { id: string; name: string; size: number; at: string | null }

/** Dòng lịch sử (SCR30 · khung "Lịch sử"). */
const EVENT: Record<string, [string, 'red' | 'brand' | 'grey']> = {
  CREATED: ['Tạo nháp', 'grey'], SUBMITTED: ['Gửi duyệt', 'brand'], RESUBMITTED: ['Gửi duyệt lại', 'brand'], WITHDRAWN: ['Rút về nháp', 'grey'],
  REJECTED: ['Bị từ chối', 'red'], APPROVED: ['Đã duyệt', 'brand'], REMOVED: ['Đã gỡ', 'red'], RESTORED: ['Khôi phục', 'brand'],
  REVISION_CREATED: ['Tạo bản sửa', 'grey'], REVISION_APPROVED: ['Bản sửa được duyệt', 'brand'],
};
const PILL: Record<string, string> = { DRAFT: s.stDraft, PENDING: s.stPending, APPROVED: s.stApproved, SCHEDULED: s.stApproved, REJECTED: s.stRejected, REMOVED: s.stDraft };

/** SCR29 · Thêm tài liệu (391:548) và SCR30 · Chỉnh sửa tài liệu (394:957). */
export function ContributionForm({ initial }: { initial?: ContentDetail }) {
  const router = useRouter();
  const edit = !!initial;
  const locked = edit && !['DRAFT', 'REJECTED'].includes(initial.status);
  const [doc, setDoc] = useState(initial);
  const [type, setType] = useState<ContentType | null>(initial?.type ?? null);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [skills, setSkills] = useState<SkillCode[]>(initial?.skills ?? []);
  const [desc, setDesc] = useState(initial?.description ?? '');
  const [body, setBody] = useState(initial?.body ?? '');
  const [notes, setNotes] = useState(initial?.reviewer_notes ?? '');
  const [files, setFiles] = useState<FileItem[]>(initial?.attachments.map((a) => ({ id: a.id, name: a.name ?? 'tệp', size: a.size, at: null })) ?? []);
  const [copyright, setCopyright] = useState(initial?.copyright_confirmed ?? false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [del, setDel] = useState(false);
  const [toast, setToast] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const replaceAt = useRef<number | null>(null);

  // "+ Đăng bài" ở Diễn đàn mở sẵn loại Bài đăng (?type=POST).
  useEffect(() => {
    if (edit) return;
    const t = new URLSearchParams(window.location.search).get('type') as ContentType | null;
    if (t && TYPES.includes(t)) setType(t);
  }, [edit]);

  const needsBody = type === 'POST' || type === 'SAMPLE_ANSWER';
  const canSubmit = !!type && title.trim() !== '' && (type === 'POST' || skills.length > 0) && copyright && !uploading && !locked;

  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(''), 3000);
  };

  const pickType = (t: ContentType | 'COURSE') => {
    if (edit || locked) return;
    // Khóa học được soạn ở trình soạn khóa học (SCR40).
    if (t === 'COURSE') {
      void api<{ id: string }>('/mod/courses', { method: 'POST', body: { title: title.trim() || 'Khóa học mới', learn_points: [], skills } })
        .then((c) => router.push(`/dong-gop/khoa-hoc/${c.id}/`))
        .catch(() => showActionError());
      return;
    }
    setType(t);
  };

  const upload = async (list: FileList | File[]) => {
    const arr = [...list];
    if (!arr.length) return;
    const bad = arr.find((f) => f.size > MAX);
    if (bad) return setErrors((e) => ({ ...e, attachment_upload_ids: `“${bad.name}” lớn hơn 20 MB` }));
    setUploading(true);
    setErrors((e) => ({ ...e, attachment_upload_ids: '' }));
    try {
      const done: FileItem[] = [];
      for (const f of arr) {
        const r = await apiUpload('contribution', f, f.name);
        done.push({ id: r.upload_id, name: f.name, size: r.size, at: new Date().toISOString() });
      }
      setFiles((cur) => {
        const at = replaceAt.current;
        replaceAt.current = null;
        if (at !== null && done.length) return cur.map((x, i) => (i === at ? done[0] : x)).concat(done.slice(1)).slice(0, 10);
        return [...cur, ...done].slice(0, 10);
      });
    } catch (e) {
      setErrors((x) => ({ ...x, attachment_upload_ids: e instanceof ApiError ? e.message : 'Không tải được tệp' }));
    } finally {
      setUploading(false);
    }
  };

  const payload = () => ({
    title: title.trim(), skills, description: desc.trim() || null, reviewer_notes: notes.trim() || null,
    attachment_upload_ids: files.map((f) => f.id), copyright_confirmed: copyright, ...(needsBody ? { body: body.trim() || null } : {}),
  });

  /** Lưu (tạo mới hoặc PATCH với If-Match). Trả tài liệu sau khi lưu. */
  const save = async (): Promise<ContentDetail | null> => {
    if (!type) {
      setErrors({ type: 'Vui lòng chọn loại tài liệu' });
      return null;
    }
    if (!title.trim()) {
      setErrors({ title: 'Vui lòng nhập tiêu đề' });
      return null;
    }
    setErrors({});
    try {
      const d = doc
        ? await api<ContentDetail>(`/contributions/${doc.id}`, { method: 'PATCH', body: payload(), headers: { 'If-Match': String(doc.version) } })
        : await api<ContentDetail>('/contributions', { method: 'POST', body: { type, ...payload() } });
      setDoc(d);
      return d;
    } catch (e) {
      if (e instanceof ApiError && e.status === 400) setErrors(e.fields);
      else if (e instanceof ApiError && e.code === 'VERSION_CONFLICT') flash('Tài liệu đã được sửa ở nơi khác. Vui lòng tải lại trang');
      else showActionError();
      return null;
    }
  };

  const saveDraft = async () => {
    setBusy(true);
    const d = await save();
    setBusy(false);
    if (d) {
      flash('✓  Đã lưu nháp');
      if (!edit) router.replace(`/dong-gop/sua/${d.id}/`);
    }
  };

  const submit = async () => {
    if (!canSubmit) {
      if (!copyright) setErrors((e) => ({ ...e, copyright_confirmed: 'Bạn cần xác nhận quyền chia sẻ nội dung' }));
      if (type !== 'POST' && !skills.length) setErrors((e) => ({ ...e, skills: 'Vui lòng chọn kỹ năng' }));
      return;
    }
    setBusy(true);
    const d = await save();
    if (d) {
      try {
        await api(`/contributions/${d.id}/submit`, { method: 'POST', body: { copyright_confirmed: true } });
        router.push('/dong-gop/');
        return;
      } catch (e) {
        if (e instanceof ApiError && e.status === 400) setErrors(e.fields);
        else showActionError();
      }
    }
    setBusy(false);
  };

  const withdraw = async () => {
    if (!doc) return;
    setBusy(true);
    try {
      setDoc(await api<ContentDetail>(`/contributions/${doc.id}/withdraw`, { method: 'POST' }));
      router.refresh();
      window.location.reload();
    } catch {
      showActionError();
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!doc) return;
    setBusy(true);
    try {
      await api(`/contributions/${doc.id}${doc.status === 'APPROVED' ? '?confirm_unpublish=1' : ''}`, { method: 'DELETE' });
      router.push('/dong-gop/');
    } catch {
      showActionError();
      setBusy(false);
    }
  };

  const rejected = doc?.status === 'REJECTED';
  const reviewer = doc?.timeline.filter((t) => t.action === 'REJECTED').pop()?.actor ?? 'người duyệt';
  const timeline = [...(doc?.timeline ?? [])].reverse();

  return (
    <div className={s.page}>
      <p className={s.crumb}><Link href="/dong-gop/">Đóng góp của tôi</Link>/ {edit ? 'Chỉnh sửa tài liệu' : 'Thêm tài liệu'}</p>
      <h1 className={s.title}>{edit ? 'Chỉnh sửa tài liệu' : 'Thêm tài liệu'}</h1>
      <div className={s.cols}>
        <form className={s.card} onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate>
          <h2 className={s.cardTitle}>{edit ? 'Chỉnh sửa tài liệu' : 'Thông tin tài liệu'}</h2>
          {rejected && (
            <div className={s.rejected} role="alert">
              <img src="/figma/m2/f-alert.svg" alt="" width={19.98} height={18.15} />
              <p>
                <b>Tài liệu bị từ chối ngày {vnDay(doc.reviewed_at)}</b>
                <span>Nhận xét của {reviewer}: “{doc.reject_comment}” Hãy sửa rồi gửi duyệt lại.</span>
              </p>
            </div>
          )}
          {locked && (
            <div className={s.info}>
              {doc?.status === 'PENDING' ? 'Tài liệu đang chờ duyệt. Rút về nháp để chỉnh sửa.' : 'Tài liệu không còn sửa được ở trạng thái này.'}
            </div>
          )}

          <fieldset className={s.field} disabled={locked}>
            <legend className={s.label}>Loại tài liệu <i>*</i></legend>
            <div className={s.chips}>
              {TYPES.map((t) => (
                <button key={t} type="button" className={`${s.chip} ${s['t' + t]} ${type === t ? s.chipOn : ''}`} aria-pressed={type === t} onClick={() => pickType(t)} disabled={edit && type !== t}>{TYPE_LABEL[t]}</button>
              ))}
              {!edit && <button type="button" className={`${s.chip} ${s.tCOURSE}`} onClick={() => pickType('COURSE')}>Khóa học</button>}
            </div>
            {errors.type && <p className={s.err}>{errors.type}</p>}
          </fieldset>

          <div className={s.field}>
            <label className={s.label} htmlFor="cf-title">Tiêu đề <i>*</i></label>
            <input id="cf-title" className={s.input} value={title} onChange={(e) => setTitle(e.target.value.slice(0, 120))} placeholder="Ví dụ: Đề Reading Cambridge 18 -Test 2" disabled={locked} aria-invalid={!!errors.title} />
            <p className={s.count}>{title.length}/120</p>
            {errors.title && <p className={s.err}>{errors.title}</p>}
          </div>

          <fieldset className={s.field} disabled={locked}>
            <legend className={s.label}>Kỹ năng <i>*</i></legend>
            <div className={s.skills}>
              {SKILLS.map((k) => (
                <button key={k} type="button" className={`${s.skill} ${skills.includes(k) ? s.chipOn : ''}`} aria-pressed={skills.includes(k)} onClick={() => setSkills((cur) => (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]))}>{SKILL_LABEL[k]}</button>
              ))}
            </div>
            {errors.skills && <p className={s.err}>{errors.skills}</p>}
          </fieldset>

          <div className={s.field}>
            <label className={s.label} htmlFor="cf-desc">Mô tả ngắn</label>
            <textarea id="cf-desc" className={s.area} value={desc} onChange={(e) => setDesc(e.target.value.slice(0, 2000))} placeholder="Mô tả nội dung và đối tượng phù hợp..." disabled={locked} />
            <p className={s.hint}>Hiển thị cho người duyệt và người học</p>
          </div>

          {needsBody && (
            <div className={s.field}>
              <label className={s.label} htmlFor="cf-body">{type === 'POST' ? 'Nội dung bài đăng' : 'Nội dung bài mẫu'}</label>
              <textarea id="cf-body" className={`${s.area} ${s.areaTall}`} value={body} onChange={(e) => setBody(e.target.value.slice(0, 50000))} placeholder="Hỗ trợ Markdown: **đậm**, *nghiêng*, danh sách..." disabled={locked} />
            </div>
          )}

          <div className={s.field}>
            <span className={s.label}>Tệp đính kèm</span>
            <input ref={input} type="file" hidden multiple accept={ACCEPT} onChange={(e) => { if (e.target.files) void upload(e.target.files); e.target.value = ''; }} />
            {files.map((f, i) => (
              <div key={f.id} className={s.file}>
                <img src="/figma/m2/f-file.svg" alt="" width={17.8} height={21.8} className={s.fileIcon} />
                <b>{f.name}</b>
                <span>{fileSize(f.size)}{f.at ? ` · tải lên ${vnDay(f.at)}` : ''}</span>
                {!locked && <button type="button" className={s.replace} onClick={() => { replaceAt.current = i; input.current?.click(); }}>Thay tệp</button>}
                {!locked && <button type="button" className={s.removeFile} onClick={() => setFiles((cur) => cur.filter((x) => x.id !== f.id))} aria-label={`Bỏ tệp ${f.name}`}><img src="/figma/m2/f-x.svg" alt="" width={10.35} height={10.35} /></button>}
              </div>
            ))}
            {!files.length && (
              <div
                className={`${s.drop} ${drag ? s.dropOn : ''}`}
                onDragOver={(e) => { e.preventDefault(); if (!locked) setDrag(true); }}
                onDragLeave={() => setDrag(false)}
                onDrop={(e) => { e.preventDefault(); setDrag(false); if (!locked) void upload(e.dataTransfer.files); }}
              >
                <img src="/figma/m2/f-upload.svg" alt="" width={23.68} height={22.77} />
                <p>Kéo thả tệp vào đây hoặc <button type="button" onClick={() => input.current?.click()} disabled={locked}>chọn từ máy</button></p>
                <span>{uploading ? 'Đang tải lên…' : 'PDF, DOCX, MP3, PNG · tối đa 20 MB'}</span>
              </div>
            )}
            {errors.attachment_upload_ids && <p className={s.err}>{errors.attachment_upload_ids}</p>}
          </div>

          <div className={s.field}>
            <label className={s.label} htmlFor="cf-notes">Đáp án và ghi chú cho người duyệt</label>
            <textarea id="cf-notes" className={`${s.area} ${s.notes}`} value={notes} onChange={(e) => setNotes(e.target.value.slice(0, 10000))} placeholder="Nhập đáp án và giải thích..." disabled={locked} />
          </div>

          <label className={s.agree}>
            <input type="checkbox" checked={copyright} onChange={(e) => setCopyright(e.target.checked)} disabled={locked} />
            <span className={s.box}>{copyright && '✓'}</span>
            Tôi xác nhận có quyền chia sẻ nội dung này và không vi phạm bản quyền.
          </label>
          {errors.copyright_confirmed && <p className={s.err}>{errors.copyright_confirmed}</p>}

          <div className={s.rule} />
          <div className={s.actions}>
            {edit ? (
              <button type="button" className={s.delete} onClick={() => setDel(true)} disabled={busy || doc?.status === 'REMOVED'}>Xóa tài liệu</button>
            ) : (
              <Link href="/dong-gop/" className={s.cancel}>Hủy</Link>
            )}
            <span className={s.grow} />
            {doc?.status === 'PENDING' ? (
              <button type="button" className={`${s.send} ${s.sendOn}`} onClick={() => void withdraw()} disabled={busy}>Rút về nháp</button>
            ) : (
              <>
                <button type="button" className={s.draft} onClick={() => void saveDraft()} disabled={busy || locked || uploading}>Lưu nháp</button>
                <button type="submit" className={`${s.send} ${canSubmit ? s.sendOn : ''}`} disabled={busy} aria-disabled={!canSubmit} aria-busy={busy}>{rejected ? 'Gửi duyệt lại' : 'Gửi duyệt'}</button>
              </>
            )}
          </div>
        </form>

        {edit && doc ? (
          <aside className={s.aside}>
            <section className={s.side}>
              <h2>Lịch sử</h2>
              <ol className={s.timeline}>
                {timeline.map((t, i) => {
                  const [label, dot] = EVENT[t.action] ?? [t.action, 'grey'];
                  const extra = t.action === 'REJECTED' ? [t.actor, t.details?.comment as string | undefined].filter(Boolean).join(' · ') : '';
                  return (
                    <li key={i}>
                      <img src={`/figma/m2/f-dot-${dot}.svg`} alt="" width={14} height={14} />
                      <b>{label}</b>
                      <span>{vnDay(t.at)}{extra ? ` · ${extra}` : ''}</span>
                    </li>
                  );
                })}
              </ol>
            </section>
            <section className={`${s.side} ${s.statusCard}`}>
              <h2>Trạng thái</h2>
              <p>Hiện tại</p>
              <span className={`${s.status} ${PILL[doc.display_status]}`}>{doc.status === 'REJECTED' ? 'Bị từ chối' : STATUS_LABEL[doc.display_status]}</span>
            </section>
          </aside>
        ) : (
          <aside className={s.aside}>
            <section className={`${s.side} ${s.flow}`}>
              <h2>Quy trình duyệt</h2>
              <ol>
                <li><i>1</i><b>Soạn và gửi duyệt</b><span>Bạn có thể lưu nháp bất cứ lúc nào</span></li>
                <li><i>2</i><b>Moderator xem xét</b><span>Thường trong vòng 3 ngày</span></li>
                <li><i>3</i><b>Nhận kết quả</b><span>Thông báo kèm nhận xét nếu bị từ chối</span></li>
                <li><i>4</i><b>Hiển thị cho người đọc</b><span>Sau khi được duyệt</span></li>
              </ol>
            </section>
            <section className={`${s.side} ${s.tips}`}>
              <h2>Lưu ý khi gửi</h2>
              <ul>
                <li>Chỉ gửi nội dung bạn có quyền chia sẻ.</li>
                <li>Đáp án cần chính xác và đầy đủ.</li>
                <li>Ghi rõ nguồn nếu tham khảo tài liệu khác.</li>
              </ul>
            </section>
          </aside>
        )}
      </div>

      {/* SCR31 · Xóa tài liệu */}
      <DeleteContentDialog item={del && doc ? doc : null} busy={busy} onClose={() => setDel(false)} onConfirm={() => void remove()} />
      {toast && <Toast style={{ position: 'fixed', left: '50%', bottom: 43, transform: 'translateX(-50%)' }}>{toast}</Toast>}
    </div>
  );
}
