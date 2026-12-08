'use client';
import { useEffect, useState } from 'react';
import type { Skill } from '@/lib/exams';
import { SKILL_COLOR } from '@/lib/attempt';
import s from './RoomHeader.module.css';

/* eslint-disable @next/next/no-img-element */
/** Thời gian còn lại theo đồng hồ của server (deadline_at) — client chỉ hiển thị. */
export function useRemaining(deadline: string | null, serverTime: string) {
  const [offset] = useState(() => new Date(serverTime).getTime() - Date.now());
  const [now, setNow] = useState(() => Date.now() + offset);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now() + offset), 1000);
    return () => clearInterval(t);
  }, [offset]);
  return deadline ? Math.max(0, Math.floor((new Date(deadline).getTime() - now) / 1000)) : null;
}

export function RoomHeader({ skill, remaining, onSubmit, busy, hideSubmit, saveState, mmss }: { skill: Skill; remaining: number | null; onSubmit: () => void; busy?: boolean; hideSubmit?: boolean; saveState?: 'saving' | 'saved' | 'error' | null; mmss?: boolean }) {
  const color = SKILL_COLOR[skill];
  const label = remaining === null ? 'No limit' : mmss ? `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}` : String(Math.ceil(remaining / 60));
  return (
    <header className={s.bar}>
      <span className={s.logo} aria-label="IELTS4U">
        <img src="/figma/header-logo.svg" alt="" className={s.mark} />
        <span className={s.text}>IELTS4U</span>
        <img src="/figma/header-logo-line.svg" alt="" className={s.line} />
        <span className={s.tag}>IELTS PREP, MADE SIMPLE</span>
      </span>
      <div className={s.timer} role="timer" aria-live="off">
        <span className={s.clock} style={{ background: color }} aria-hidden />
        <span>
          <span style={{ color }}>{label}</span>
          {remaining !== null && ' minutes remaining'}
        </span>
      </div>
      {!hideSubmit && (
        <>
          <button type="button" className={s.submit} style={{ background: color }} onClick={onSubmit} disabled={busy}>Submit</button>
          <img src="/figma/m1/room-send.svg" alt="" className={s.send} />
        </>
      )}
      {saveState && <span className={s.saved} role="status">{saveState === 'saving' ? 'Đang lưu…' : saveState === 'saved' ? 'Đã lưu' : 'Chưa lưu được — đang thử lại'}</span>}
    </header>
  );
}
