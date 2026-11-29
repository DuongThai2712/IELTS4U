'use client';
import { useCallback, useEffect, useState } from 'react';
import { AccountShell, Notice, useDirtyGuard } from '@/components/account/AccountShell';
import { Button } from '@/components/Button';
import { Toast } from '@/components/Toast';
import { api, ApiError } from '@/lib/api';
import { BANDS, LEVELS, parseVnDate, SKILLS } from '@/lib/goals';
import s from './page.module.css';

interface Goals {
  target_band: string;
  exam_date: string | null;
  current_level: string | null;
  priority_skills: string[];
  daily_study_minutes: number | null;
  reminder: { enabled: boolean; time: string | null };
}
interface FormState { band: string | null; date: string; level: string; skills: string[]; minutes: number | null; remind: boolean; time: string }

const MINUTES = [
  [15, '15 phút'],
  [30, '30 phút'],
  [60, '60 phút'],
  [90, '90+ phút'],
] as const;
const toVn = (iso: string | null) => (iso ? iso.split('-').reverse().join('/') : '');
const fromGoals = (g: Goals | null): FormState => ({
  band: g?.target_band ?? null,
  date: toVn(g?.exam_date ?? null),
  level: g?.current_level ?? '',
  skills: g?.priority_skills ?? [],
  minutes: g?.daily_study_minutes ?? null,
  remind: g?.reminder.enabled ?? false,
  time: g?.reminder.time ?? '20:00',
});
const same = (a: FormState, b: FormState) => JSON.stringify({ ...a, skills: [...a.skills].sort() }) === JSON.stringify({ ...b, skills: [...b.skills].sort() });

function Tick() {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/figma/icon-tick-green.svg" alt="" width={24} height={24} />;
}

function GoalsForm({ onResult }: { onResult: (r: 'ok' | 'error' | null) => void }) {
  const { setDirty } = useDirtyGuard();
  const [base, setBase] = useState<FormState | null>(null);
  const [v, setV] = useState<FormState | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api<Goals | null>('/me/goals').then((g) => (setBase(fromGoals(g)), setV(fromGoals(g))), () => onResult('error'));
  }, [onResult]);

  const dirty = !!v && !!base && !same(v, base);

  const save = useCallback(async (): Promise<boolean> => {
    if (!v?.band) return (setErr('Vui lòng chọn band mục tiêu'), onResult('error'), false);
    const iso = v.date.trim() ? parseVnDate(v.date) : null;
    if (v.date.trim() && !iso) return (setErr('Ngày thi không hợp lệ (dd/mm/yyyy)'), onResult('error'), false);
    setSaving(true);
    try {
      const g = await api<Goals>('/me/goals', {
        method: 'PUT',
        body: { target_band: v.band, exam_date: iso, current_level: v.level || null, priority_skills: v.skills, daily_study_minutes: v.minutes, reminder: { enabled: v.remind, time: v.remind ? v.time : null } },
      });
      setBase(fromGoals(g));
      setV(fromGoals(g));
      setErr(null);
      onResult('ok');
      return true;
    } catch (e) {
      setErr(e instanceof ApiError ? (Object.values(e.fields)[0] ?? e.message) : 'Không thể kết nối. Vui lòng thử lại.');
      onResult('error');
      return false;
    } finally {
      setSaving(false);
    }
  }, [v, onResult]);

  useEffect(() => {
    setDirty(dirty ? save : null);
    return () => setDirty(null);
  }, [dirty, save, setDirty]);

  if (!v) return <div className={s.grid} />;
  const set = (p: Partial<FormState>) => setV({ ...v, ...p });

  return (
    <div className={s.grid}>
      <p className={`${s.abs} ${s.label}`} style={{ left: 66, top: 40 }}>Band mục tiêu</p>
      <div className={`${s.abs} ${s.chips}`} style={{ left: 98, top: 81 }} role="group" aria-label="Band mục tiêu">
        {BANDS.map((b) => (
          <button key={b} type="button" className={s.chip} aria-pressed={v.band === b} onClick={() => set({ band: b })}>
            {v.band === b && <Tick />}
            {b}
          </button>
        ))}
      </div>

      <label className={`${s.abs} ${s.label}`} style={{ left: 66, top: 204 }} htmlFor="g-date">Ngày thi dự kiến</label>
      <div className={`${s.abs} ${s.box}`} style={{ left: 66, top: 245 }}>
        <input id="g-date" placeholder="dd/mm/yyyy (tùy chọn)" inputMode="numeric" maxLength={10} value={v.date} onChange={(e) => set({ date: e.target.value })} />
      </div>

      <label className={`${s.abs} ${s.label}`} style={{ left: 689, top: 204 }} htmlFor="g-level">Trình độ hiện tại</label>
      <div className={`${s.abs} ${s.box} ${s.boxLevel}`} style={{ left: 689, top: 245 }}>
        <select id="g-level" value={v.level} onChange={(e) => set({ level: e.target.value })} className={v.level ? '' : s.empty}>
          <option value="" disabled>Chọn mức</option>
          {LEVELS.map(([val, l]) => (
            <option key={val} value={val}>{l}</option>
          ))}
        </select>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/figma/icon-caret-down.svg" alt="" width={17} height={15} className={s.caret} />
      </div>

      <p className={`${s.abs} ${s.label}`} style={{ left: 66, top: 364 }}>
        Kỹ năng ưu tiên<span className={s.labelSub}>(được phép chọn nhiều)</span>
      </p>
      <div className={`${s.abs} ${s.chips}`} style={{ left: 55, top: 405 }} role="group" aria-label="Kỹ năng ưu tiên">
        {SKILLS.map(([val, l]) => {
          const on = v.skills.includes(val);
          return (
            <button key={val} type="button" className={s.chip} aria-pressed={on} onClick={() => set({ skills: on ? v.skills.filter((x) => x !== val) : [...v.skills, val] })}>
              {on && <Tick />}
              {l}
            </button>
          );
        })}
      </div>

      <p className={`${s.abs} ${s.label}`} style={{ left: 689, top: 364 }}>Thời gian học mỗi ngày</p>
      <div className={`${s.abs} ${s.chips} ${s.chipsMin}`} style={{ left: 689, top: 405 }} role="group" aria-label="Thời gian học mỗi ngày">
        {MINUTES.map(([m, l]) => (
          <button key={m} type="button" className={s.chip} aria-pressed={v.minutes === m} onClick={() => set({ minutes: m })}>
            {v.minutes === m && <Tick />}
            {l}
          </button>
        ))}
      </div>

      <p className={`${s.abs} ${s.label}`} style={{ left: 66, top: 528 }}>Nhắc ôn tập</p>
      <div className={`${s.abs} ${s.remind}`} style={{ left: 66, top: 569 }}>
        <button type="button" role="switch" aria-checked={v.remind} aria-label="Bật nhắc ôn tập" className={s.switch} onClick={() => set({ remind: !v.remind })} />
        <span className={s.remindText}>Nhắc tôi ôn tập lúc</span>
        {/* Hiển thị "20 : 00" (24 giờ) đúng Figma, không phụ thuộc định dạng giờ của trình duyệt. */}
        <span className={`${s.time} ${v.remind ? '' : s.timeOff}`}>
          <select aria-label="Giờ" disabled={!v.remind} value={v.time.slice(0, 2)} onChange={(e) => set({ time: `${e.target.value}:${v.time.slice(3, 5)}` })}>
            {Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0')).map((h) => (
              <option key={h} value={h}>{h}</option>
            ))}
          </select>
          :
          <select aria-label="Phút" disabled={!v.remind} value={v.time.slice(3, 5)} onChange={(e) => set({ time: `${v.time.slice(0, 2)}:${e.target.value}` })}>
            {Array.from({ length: 12 }, (_, m) => String(m * 5).padStart(2, '0')).map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </span>
      </div>

      {err && <p className={`${s.abs} ${s.err}`} style={{ left: 66, top: 660 }} role="alert">{err}</p>}
      <div className={`${s.abs} ${s.save}`} style={{ left: 966, top: 706 }}>
        <Button onClick={() => save()} disabled={!dirty} loading={saving}>Lưu thay đổi</Button>
      </div>
    </div>
  );
}

/** SCR10 Mục tiêu học tập. Lưu xong → toast "Đã lưu mục tiêu" (2062:441). */
export default function GoalsPage() {
  const [result, setResult] = useState<'ok' | 'error' | null>(null);
  useEffect(() => {
    if (result !== 'ok') return;
    const t = setTimeout(() => setResult(null), 2000);
    return () => clearTimeout(t);
  }, [result]);
  return (
    <AccountShell notice={result === 'error' ? <Notice kind="warning">Không thể lưu thay đổi. Vui lòng kiểm tra lại và thử lại</Notice> : null}>
      <div style={{ position: 'relative' }}>
        <GoalsForm onResult={setResult} />
        {/* Vị trí: nút Lưu (966, 706) + (-33, 56) theo prototype. */}
        {result === 'ok' && <Toast style={{ left: 933, top: 762 }}>Đã lưu mục tiêu học tập</Toast>}
      </div>
    </AccountShell>
  );
}
