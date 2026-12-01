'use client';
import { useEffect, useState } from 'react';
import { Modal } from '@/components/Modal';
import { api, apiUpload, ApiError } from '@/lib/api';
import { CATEGORY_LABEL, type PostCategory } from '@/lib/content';
import s from './PostEditor.module.css';

interface Detail { id: string; title: string; category: PostCategory; body_markdown: string; cover_upload_id: string | null; pinned: boolean; status: string; publish_at: string | null }

const toLocal = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');

/**
 * Soạn / sửa bài đăng của Moderator, Admin (nút "+ Soạn bài đăng", "Sửa" ở 364:6249).
 * Figma chưa có màn soạn riêng: dùng hộp thoại cùng kiểu với các hộp thoại khu quản trị.
 */
export function PostEditor({ id, open, onClose, onSaved }: { id: string | null; open: boolean; onClose: () => void; onSaved: (msg: string) => void }) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<PostCategory>('ANNOUNCEMENT');
  const [body, setBody] = useState('');
  const [cover, setCover] = useState<string | null>(null);
  const [coverName, setCoverName] = useState('');
  const [pinned, setPinned] = useState(false);
  const [when, setWhen] = useState<'draft' | 'now' | 'later'>('now');
  const [at, setAt] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (!id) {
      setTitle(''); setCategory('ANNOUNCEMENT'); setBody(''); setCover(null); setCoverName(''); setPinned(false); setWhen('now'); setAt('');
      return;
    }
    api<Detail>(`/mod/posts/${id}`).then((d) => {
      setTitle(d.title); setCategory(d.category); setBody(d.body_markdown); setCover(d.cover_upload_id); setCoverName(d.cover_upload_id ? 'Ảnh bìa hiện tại' : ''); setPinned(d.pinned);
      setWhen(d.status === 'DRAFT' ? 'draft' : d.status === 'SCHEDULED' ? 'later' : 'now'); setAt(toLocal(d.publish_at));
    }).catch(() => setErrors({ _: 'Không tải được bài đăng' }));
  }, [open, id]);

  const save = async () => {
    if (when === 'later' && (!at || new Date(at).getTime() <= Date.now())) return setErrors({ publish_at: 'Chọn thời điểm đăng trong tương lai' });
    setBusy(true);
    setErrors({});
    const body2 = { title: title.trim(), category, body_markdown: body, cover_upload_id: cover, pinned, publish: when !== 'draft', publish_at: when === 'later' ? new Date(at).toISOString() : when === 'now' && id ? null : undefined };
    try {
      if (id) await api(`/mod/posts/${id}`, { method: 'PATCH', body: body2 });
      else await api('/mod/posts', { method: 'POST', body: body2 });
      onSaved(when === 'draft' ? '✓  Đã lưu nháp bài đăng' : when === 'later' ? '✓  Đã lên lịch bài đăng' : '✓  Đã đăng bài');
    } catch (e) {
      if (e instanceof ApiError && e.status === 400) setErrors(e.fields);
      else setErrors({ _: e instanceof ApiError ? e.message : 'Đã xảy ra lỗi. Vui lòng thử lại.' });
    } finally {
      setBusy(false);
    }
  };

  const upload = async (f: File) => {
    try {
      const r = await apiUpload('cover', f, f.name);
      setCover(r.upload_id);
      setCoverName(f.name);
    } catch (e) {
      setErrors({ cover_upload_id: e instanceof ApiError ? e.message : 'Không tải được ảnh' });
    }
  };

  return (
    <Modal open={open} onClose={onClose} label={id ? 'Sửa bài đăng' : 'Soạn bài đăng'} busy={busy}>
      <div className={s.dlg}>
        <h2>{id ? 'Sửa bài đăng' : 'Soạn bài đăng'}</h2>
        <label className={s.field}>Tiêu đề <i>*</i>
          <input value={title} onChange={(e) => setTitle(e.target.value.slice(0, 200))} placeholder="Ví dụ: Thông báo bảo trì hệ thống ngày 05/11" />
          {errors.title && <em>{errors.title}</em>}
        </label>
        <div className={s.row}>
          <label className={s.field}>Loại bài đăng <i>*</i>
            <select value={category} onChange={(e) => setCategory(e.target.value as PostCategory)}>
              {(['ANNOUNCEMENT', 'TIP', 'NEWS'] as PostCategory[]).map((k) => <option key={k} value={k}>{CATEGORY_LABEL[k]}</option>)}
            </select>
          </label>
          <label className={s.field}>Ảnh bìa (JPG/PNG, tối đa 5 MB)
            <span className={s.file}>
              <input type="file" accept="image/png,image/jpeg" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ''; }} />
              {coverName && <b>{coverName}<button type="button" onClick={() => { setCover(null); setCoverName(''); }} aria-label="Bỏ ảnh bìa">×</button></b>}
            </span>
            {errors.cover_upload_id && <em>{errors.cover_upload_id}</em>}
          </label>
        </div>
        <label className={s.field}>Nội dung <i>*</i>
          <textarea value={body} onChange={(e) => setBody(e.target.value.slice(0, 50000))} placeholder="Hỗ trợ Markdown: **đậm**, *nghiêng*, danh sách, liên kết…" />
          {errors.body_markdown && <em>{errors.body_markdown}</em>}
        </label>
        <div className={s.opts} role="radiogroup" aria-label="Thời điểm đăng">
          <label><input type="radio" checked={when === 'now'} onChange={() => setWhen('now')} />Đăng ngay</label>
          <label><input type="radio" checked={when === 'later'} onChange={() => setWhen('later')} />Lên lịch</label>
          {when === 'later' && <input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} aria-label="Thời điểm đăng" />}
          <label><input type="radio" checked={when === 'draft'} onChange={() => setWhen('draft')} />Lưu nháp</label>
          <label className={s.pin}><input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />Ghim lên đầu diễn đàn</label>
        </div>
        {(errors.publish_at || errors._) && <p className={s.err}>{errors.publish_at ?? errors._}</p>}
        <div className={s.actions}>
          <button type="button" className={s.cancel} onClick={onClose} disabled={busy}>Hủy</button>
          <button type="button" className={s.save} onClick={() => void save()} disabled={busy || !title.trim() || !body.trim()} aria-busy={busy}>{when === 'draft' ? 'Lưu nháp' : when === 'later' ? 'Lên lịch' : 'Đăng bài'}</button>
        </div>
      </div>
    </Modal>
  );
}
