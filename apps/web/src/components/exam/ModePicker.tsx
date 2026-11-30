'use client';
import { useEffect, useState } from 'react';
import { Modal } from '@/components/Modal';
import type { SkillInfo } from '@/lib/exams';
import s from './ModePicker.module.css';

/* eslint-disable @next/next/no-img-element */
export const SKILL_COLOR = { LISTENING: '#26b3cc', READING: '#166534', WRITING: '#d97706', SPEAKING: '#9f1239' } as const;
const KEY = { LISTENING: 'L', READING: 'R', WRITING: 'W', SPEAKING: 'S' } as const;
/** DD05 (Listening), DD04 (Reading; Writing dùng chung vì cùng 60 phút), DD06 (Speaking). null = "No limit". */
const TIMES: Record<SkillInfo['skill'], (number | null)[]> = {
  LISTENING: [null, 10, 15, 20, 25, 30, 32],
  READING: [null, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60],
  WRITING: [null, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60],
  SPEAKING: [null, 10, 13],
};
const unit = (sk: SkillInfo) => (sk.skill === 'WRITING' ? ['task', 'tasks'] : ['part', 'parts']);
const qWord = (n: number) => (n === 1 ? 'question' : 'questions');
/** Writing: mỗi task tính là 1 câu ("2 tasks - 2 questions"). */
const qOf = (sk: SkillInfo, p?: SkillInfo['parts'][number]) => (sk.skill === 'WRITING' ? (p ? 1 : sk.parts.length) : p ? p.questions : sk.questions);
const pName = (sk: SkillInfo, p: SkillInfo['parts'][number]) => (sk.skill === 'WRITING' ? `Task ${p.order}` : `Part ${p.order}`);

export interface ModeChoice { mode: 'PRACTICE' | 'SIMULATION'; part_ids?: string[]; time_limit_minutes?: number | null }

/** Popup "CHỌN CHẾ ĐỘ" cho từng kỹ năng. */
export function ModePicker({ skill, onClose, onStart, busy, error }: { skill: SkillInfo | null; onClose: () => void; onStart: (c: ModeChoice) => void; busy: boolean; error: string }) {
  const [parts, setParts] = useState<string[]>([]);
  const [time, setTime] = useState<number | null>(null);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    if (!skill) return;
    setParts(skill.parts.map((p) => p.id));
    setTime(skill.duration_minutes);
    setMenu(false);
  }, [skill]);
  if (!skill) return <Modal open={false} onClose={onClose} label="Chọn chế độ">{null}</Modal>;
  const k = KEY[skill.skill];
  const color = SKILL_COLOR[skill.skill];
  const all = parts.length === skill.parts.length;
  const [u1, uN] = unit(skill);
  const check = (on: boolean) => <img src={`/figma/m1/mode-${on ? 'on' : 'off'}-${k}.svg`} alt="" />;
  const toggle = (id: string) => setParts((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const fmt = (t: number | null) => (t === null ? 'No limit' : `${t} phút`);

  return (
    <Modal open onClose={onClose} label="Chọn chế độ" busy={busy}>
      <div className={s.box}>
        <div className={s.top}>
          <h2 style={{ color }}>CHỌN CHẾ ĐỘ</h2>
          <button type="button" className={s.close} onClick={onClose} aria-label="Đóng"><img src="/figma/m1/mode-close.svg" alt="" /></button>
        </div>
        <div className={s.cards}>
          <section className={s.card} aria-label="Practice mode">
            <div className={s.cardHead}>
              <img src={`/figma/m1/mode-book-${k}.svg`} alt="" width={30} height={30} />
              <h3>Practice mode</h3>
            </div>
            <div className={s.tip}>
              <img src="/figma/m1/mode-bulb.svg" alt="" width={24} height={24} />
              <p>Phù hợp cho việc cải thiện sự chính xác và dùng thời gian cho từng phần</p>
            </div>
            <div className={s.block}>
              <p className={s.step} data-n="1">Chọn part/ task(s) bạn muốn luyện tập:</p>
              <button type="button" className={s.opt} role="checkbox" aria-checked={all} onClick={() => setParts(all ? [] : skill.parts.map((p) => p.id))}>
                {check(all)}Full parts ({skill.parts.length} {skill.parts.length === 1 ? u1 : uN} - {qOf(skill)} {qWord(qOf(skill))})
              </button>
              {skill.parts.map((p) => (
                <button key={p.id} type="button" className={s.opt} role="checkbox" aria-checked={!all && parts.includes(p.id)} onClick={() => (all ? setParts([p.id]) : toggle(p.id))}>
                  {check(!all && parts.includes(p.id))}
                  {pName(skill, p)} ({qOf(skill, p)} {qWord(qOf(skill, p))})
                </button>
              ))}
            </div>
            <div className={s.block}>
              <p className={s.step} data-n="2">Chọn giới hạn thời gian:</p>
              <div className={s.time}>
                <button type="button" className={s.timeBtn} aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
                  <span>{fmt(time)}</span>
                  <span aria-hidden>&gt;</span>
                </button>
                {menu && (
                  <div className={s.timeMenu} role="menu">
                    {TIMES[skill.skill].map((t) => (
                      <button key={String(t)} type="button" role="menuitemradio" aria-checked={t === time} onClick={() => (setTime(t), setMenu(false))}>{fmt(t)}</button>
                    ))}
                  </div>
                )}
              </div>
            </div>
            {error && <p className={s.err} role="alert">{error}</p>}
            <button type="button" className={s.start} style={{ background: color }} disabled={busy || !parts.length} onClick={() => onStart({ mode: 'PRACTICE', part_ids: parts, time_limit_minutes: time })}>Bắt đầu ngay</button>
          </section>
          <section className={`${s.card} ${s.sim}`} aria-label="Stimulation test mode">
            <>
              <div className={s.cardHead}>
                <img src={`/figma/m1/mode-doc-${k}.svg`} alt="" width={30} height={40} />
                <h3>Stimulation test mode</h3>
              </div>
              <div className={s.tip}>
                <img src="/figma/m1/mode-bulb.svg" alt="" width={24} height={24} />
                <p>Phù hợp cho việc cải thiện sự chính xác và dùng thời gian cho từng phần</p>
              </div>
              <div className={s.info}>
                <b>Thông tin bài thi</b>
                <p>Full parts ({skill.duration_minutes} minutes - {skill.parts.length} {skill.parts.length === 1 ? u1 : uN} - {qOf(skill)} {qWord(qOf(skill))})</p>
              </div>
            </>
            <button type="button" className={s.start} style={{ background: color }} disabled={busy} onClick={() => onStart({ mode: 'SIMULATION' })}>Bắt đầu ngay</button>
          </section>
        </div>
      </div>
    </Modal>
  );
}
