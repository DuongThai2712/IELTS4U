'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import authStyles from '@/components/auth/AuthShell.module.css';
import { Button } from '@/components/Button';
import { RequireAuth } from '@/components/RequireAuth';
import { api, ApiError } from '@/lib/api';
import { BANDS, LEVELS, parseVnDate, SKILLS } from '@/lib/goals';
import s from './page.module.css';

function Tick() {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/figma/icon-tick-green.svg" alt="" width={24} height={24} />;
}

function Onboarding() {
  const router = useRouter();
  const [band, setBand] = useState<string | null>(null);
  const [date, setDate] = useState('');
  const [level, setLevel] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function start() {
    if (!band) return;
    let iso: string | null = null;
    if (date.trim()) {
      iso = parseVnDate(date);
      if (!iso) return setErr('Ngày không hợp lệ (dd/mm/yyyy)');
    }
    setErr(null);
    setLoading(true);
    try {
      await api('/me/goals', { method: 'PUT', body: { target_band: band, exam_date: iso, current_level: level || null, priority_skills: skills } });
      router.replace('/trang-chu');
    } catch (e) {
      setErr(e instanceof ApiError ? (Object.values(e.fields)[0] ?? e.message) : 'Không thể kết nối. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={s.page}>
      <div className={s.inner}>
        {/* SCR06 không có "← Về trang chủ" và logo không bấm được (G10). */}
        <div className={`${authStyles.logo} ${s.logo}`} aria-label="IELTS4U">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/figma/logo-pen.svg" alt="" />
          <span className={authStyles.logoText}>IELTS4U</span>
        </div>
        <div className={s.head}>
          <h1 className={s.title}>MỤC TIÊU HỌC TẬP CỦA BẠN</h1>
          <p className={s.sub}>Giúp chúng tôi gợi ý lộ trình và dự đoán band phù hợp</p>
        </div>
        <div className={s.form}>
          <h2 className={`${s.h2} ${s.indent}`}>Band mục tiêu</h2>
          <div className={s.chips} role="group" aria-label="Band mục tiêu">
            {BANDS.map((b) => (
              <button key={b} type="button" className={s.chip} aria-pressed={band === b} onClick={() => setBand(b)}>
                {band === b && <Tick />}
                {b}
              </button>
            ))}
          </div>
          <div className={s.section}>
            <h2 className={`${s.h2} ${s.indent}`}>Ngày thi dự kiến (tùy chọn)</h2>
            <label className={s.box}>
              <span className="sr-only">Ngày thi dự kiến</span>
              <input inputMode="numeric" placeholder="dd/mm/yyyy" value={date} maxLength={10} onChange={(e) => setDate(e.target.value)} />
            </label>
          </div>
          <div className={s.section}>
            <h2 className={s.h2}>Trình độ hiện tại</h2>
            <label className={s.box}>
              <span className="sr-only">Trình độ hiện tại</span>
              <select value={level} onChange={(e) => setLevel(e.target.value)} className={level ? '' : s.empty}>
                <option value="" disabled>
                  Chọn mức
                </option>
                {LEVELS.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/figma/icon-caret-down.svg" alt="" width={17} height={15} className={s.caret} />
            </label>
          </div>
          <div className={s.section}>
            <div className={s.skillHead}>
              <h2 className={s.h2}>Kỹ năng ưu tiên</h2>
              <span>(được phép chọn nhiều)</span>
            </div>
            <div className={s.chips} role="group" aria-label="Kỹ năng ưu tiên">
              {SKILLS.map(([v, l]) => {
                const on = skills.includes(v);
                return (
                  <button key={v} type="button" className={s.chip} aria-pressed={on} onClick={() => setSkills((o) => (on ? o.filter((x) => x !== v) : [...o, v]))}>
                    {on && <Tick />}
                    {l}
                  </button>
                );
              })}
            </div>
          </div>
          {err && (
            <p className={s.err} role="alert">
              {err}
            </p>
          )}
          <div className={s.actionsWrap}>
            <Button size="M" width={510} onClick={start} disabled={!band} loading={loading}>
              Bắt đầu
            </Button>
            <button type="button" className={s.skip} onClick={() => router.replace('/trang-chu')}>
              Bỏ qua, thiết lập sau
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <RequireAuth>
      <Onboarding />
    </RequireAuth>
  );
}
