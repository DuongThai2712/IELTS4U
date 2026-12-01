'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccountShell, Notice, useDirtyGuard } from '@/components/account/AccountShell';
import { AvatarCropper, avatarFileError } from '@/components/account/AvatarCropper';
import { Button } from '@/components/Button';
import { api, ApiError } from '@/lib/api';
import { useAuth, type Me } from '@/lib/auth';
import { parseVnDate } from '@/lib/goals';
import s from './page.module.css';

const toVn = (iso: string | null) => (iso ? iso.split('-').reverse().join('/') : '');

function ProfileForm({ onResult }: { onResult: (r: 'ok' | 'error' | null) => void }) {
  const { me, reload } = useAuth();
  const { setDirty } = useDirtyGuard();
  const initial = useCallback((m: Me) => ({ name: m.display_name, birth: toVn(m.birth_date), bio: m.bio ?? '' }), []);
  const [v, setV] = useState(() => initial(me!));
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const [crop, setCrop] = useState<File | null>(null);
  const [avatarErr, setAvatarErr] = useState<string | null>(null);
  const base = initial(me!);
  const dirty = v.name !== base.name || v.birth !== base.birth || v.bio !== base.bio;

  const save = useCallback(async (): Promise<boolean> => {
    const birth = v.birth.trim() ? parseVnDate(v.birth) : null;
    if (v.birth.trim() && !birth) {
      setErrs({ birth: 'Ngày sinh không hợp lệ (dd/mm/yyyy)' });
      onResult('error');
      return false;
    }
    setSaving(true);
    try {
      await api('/me', { method: 'PATCH', body: { display_name: v.name, birth_date: birth, bio: v.bio || null } });
      await reload();
      setErrs({});
      onResult('ok');
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.code === 'VALIDATION_FAILED') setErrs({ name: e.fields.display_name ?? '', birth: e.fields.birth_date ?? '', bio: e.fields.bio ?? '' });
      onResult('error');
      return false;
    } finally {
      setSaving(false);
    }
  }, [v, reload, onResult]);

  useEffect(() => {
    setDirty(dirty ? save : null);
    return () => setDirty(null);
  }, [dirty, save, setDirty]);

  return (
    <div className={s.grid}>
      {/* Rê chuột lên ảnh hiện biểu tượng máy ảnh (133:1181); bấm ảnh hoặc "Đổi ảnh" để chọn tệp rồi mở MD06. */}
      <button type="button" className={s.avatar} onClick={() => picker.current?.click()} aria-label="Đổi ảnh đại diện">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {me?.avatar_url && <img src={me.avatar_url} alt="" />}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/figma/md06/camera.svg" alt="" width={80} height={60} className={s.camera} />
      </button>
      <button type="button" className={s.change} onClick={() => picker.current?.click()}>
        Đổi ảnh
      </button>
      <input ref={picker} type="file" accept="image/jpeg,image/png" hidden onChange={(e) => {
        const f = e.target.files?.[0];
        e.target.value = '';
        if (!f) return;
        const bad = avatarFileError(f);
        setAvatarErr(bad);
        if (!bad) setCrop(f);
      }} />
      {avatarErr && <p className={`${s.err} ${s.avatarErr}`} role="alert">{avatarErr}</p>}
      {crop && <AvatarCropper file={crop} onClose={() => setCrop(null)} onSaved={() => (setCrop(null), void reload(), onResult('ok'))} />}
      <form className={s.form} onSubmit={(e) => (e.preventDefault(), dirty && save())} noValidate>
        <div className={s.group}>
          <label className={s.label} htmlFor="pf-name">Họ tên hiển thị</label>
          <input id="pf-name" className={s.input} value={v.name} maxLength={100} onChange={(e) => setV({ ...v, name: e.target.value })} />
          {errs.name && <p className={s.err}>{errs.name}</p>}
        </div>
        <div className={s.group}>
          <label className={s.label} htmlFor="pf-email">Email</label>
          <input id="pf-email" className={`${s.input} ${s.readonly}`} value={me!.email} readOnly />
        </div>
        <div className={s.group}>
          <label className={s.label} htmlFor="pf-birth">Ngày sinh</label>
          <input id="pf-birth" className={s.input} placeholder="dd/mm/yyyy (tùy  chọn)" inputMode="numeric" maxLength={10} value={v.birth} onChange={(e) => setV({ ...v, birth: e.target.value })} />
          {errs.birth && <p className={s.err}>{errs.birth}</p>}
        </div>
        <div className={s.group}>
          <label className={`${s.label} ${s.bioLabel}`} htmlFor="pf-bio">Giới thiệu ngắn</label>
          <div className={s.bioWrap}>
            <textarea id="pf-bio" className={s.bio} placeholder="Viết vài dòng về bạn..." maxLength={160} value={v.bio} onChange={(e) => setV({ ...v, bio: e.target.value })} />
            <span className={s.count}>{v.bio.length}/160</span>
          </div>
          {errs.bio && <p className={s.err}>{errs.bio}</p>}
        </div>
      </form>
      <div className={s.save}>
        <Button onClick={() => save()} disabled={!dirty} loading={saving}>
          Lưu thay đổi
        </Button>
      </div>
    </div>
  );
}

/** SCR09 Hồ sơ (133:856 · 133:1181 rê chuột lên ảnh · 133:1311 lưu thành công · 133:1373 lỗi khi lưu · MD05 · MD06 cắt ảnh). */
export default function ProfilePage() {
  const [result, setResult] = useState<'ok' | 'error' | null>(null);
  useEffect(() => {
    if (result !== 'ok') return;
    const t = setTimeout(() => setResult(null), 3000);
    return () => clearTimeout(t);
  }, [result]);
  return (
    <AccountShell
      notice={
        result === 'ok' ? <Notice kind="ok">Đã lưu thay đổi</Notice> : result === 'error' ? <Notice kind="warning">Không thể lưu thay đổi. Vui lòng kiểm tra lại và thử lại</Notice> : null
      }
    >
      <ProfileForm onResult={setResult} />
    </AccountShell>
  );
}
