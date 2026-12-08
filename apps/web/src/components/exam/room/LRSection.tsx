'use client';
import { Fragment, useMemo, useState } from 'react';
import type { AttemptView, GroupView, QView } from '@/lib/attempt';
import { choicesOf, SKILL_COLOR, SKILL_TINT } from '@/lib/attempt';
import { AudioPlayer } from './AudioPlayer';
import s from './LRSection.module.css';

type Value = string | string[];

function Answer({ g, q, value, onChange, onBlur }: { g: GroupView; q: QView; value: Value | undefined; onChange: (v: Value) => void; onBlur: () => void }) {
  const choices = choicesOf(g.type, q, g);
  if (!choices) {
    return <input id={`q-${q.id}`} className={s.input} value={typeof value === 'string' ? value : ''} onChange={(e) => onChange(e.target.value)} onBlur={onBlur} maxLength={200} autoComplete="off" spellCheck={false} aria-label={`Câu ${q.number}`} />;
  }
  const multi = g.type === 'MCQ_MULTI';
  const cur = Array.isArray(value) ? value : value ? [value] : [];
  return (
    <div className={s.opts} role={multi ? 'group' : 'radiogroup'} aria-label={`Câu ${q.number}`}>
      {choices.map((c, i) => (
        <label key={c} className={s.opt}>
          <input
            id={i === 0 ? `q-${q.id}` : undefined}
            type={multi ? 'checkbox' : 'radio'}
            name={`q-${q.id}`}
            checked={cur.includes(c)}
            onChange={() => onChange(multi ? (cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c]) : c)}
            onBlur={onBlur}
          />
          {c}
        </label>
      ))}
    </div>
  );
}

/** Listening / Reading kiểu Inspera (chủ dự án duyệt vòng 22): trái là đề (đoạn đọc hoặc nội dung câu hỏi), phải là ô trả lời. */
export function LRSection({ view, answers, setAnswer, flush }: { view: AttemptView; answers: Record<string, Value>; setAnswer: (id: string, v: Value) => void; flush: () => void }) {
  const skill = view.section.skill;
  const parts = view.section.parts;
  const [pi, setPi] = useState(0);
  const [cur, setCur] = useState<string | null>(null);
  const part = parts[pi];
  const qs = useMemo(() => part.groups.flatMap((g) => g.questions.map((q) => ({ g, q }))), [part]);
  const first = qs[0]?.q.number ?? 0;
  const last = qs[qs.length - 1]?.q.number ?? 0;
  const curGroup = qs.find((x) => x.q.id === cur)?.g ?? part.groups[0];
  const vars = { ['--c' as string]: SKILL_COLOR[skill], ['--t' as string]: SKILL_TINT[skill] };
  const done = (id: string) => {
    const v = answers[id];
    return Array.isArray(v) ? v.length > 0 : !!v?.trim();
  };
  const go = (id: string) => {
    setCur(id);
    const el = document.getElementById(`q-${id}`);
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el?.focus({ preventScroll: true });
  };

  return (
    <div className={s.wrap} style={vars}>
      {skill === 'LISTENING' && view.section.audio && (
        <div className={s.player}>
          <AudioPlayer src={view.section.audio.file_url} singlePlay={view.section.audio.single_play} />
        </div>
      )}
      <h1 className={`${s.part} ${skill === 'READING' ? s.partRead : ''}`}>PART {part.order}</h1>
      <h2 className={s.qrange} style={{ color: SKILL_COLOR[skill] }}>{skill === 'READING' ? `READING PASSAGE ${part.order}` : `QUESTION ${first}-${last}`}</h2>
      <p className={s.instr}>{curGroup?.instructions}</p>
      <div className={s.panels}>
        <section className={s.panel} aria-label="Phần câu hỏi">
          {part.stimulus.passage ? (
            <div className={s.passage}>{part.stimulus.passage}</div>
          ) : (
            part.groups.map((g) => (
              <div key={g.id} className={s.group}>
                <p className={s.groupHead}>{g.instructions}</p>
                {g.questions.map((q) => (
                  <p key={q.id} className={s.prompt}><span className={s.num}>{q.number}</span>{q.prompt}</p>
                ))}
              </div>
            ))
          )}
        </section>
        <section className={`${s.panel} ${s.panelRight}`} aria-label="Phần trả lời">
          {part.groups.map((g) => (
            <div key={g.id} className={s.group}>
              {part.stimulus.passage && <p className={s.groupHead}>{g.instructions}</p>}
              {g.questions.map((q) => (
                <div key={q.id} className={s.q} onFocus={() => setCur(q.id)}>
                  <div className={s.qHead}>
                    <span className={s.num}>{q.number}</span>
                    {part.stimulus.passage && <span>{q.prompt}</span>}
                  </div>
                  <Answer g={g} q={q} value={answers[q.id]} onChange={(v) => setAnswer(q.id, v)} onBlur={flush} />
                </div>
              ))}
            </div>
          ))}
        </section>
      </div>
      <nav className={s.nav} aria-label="Điều hướng câu hỏi">
        {parts.map((p, i) =>
          i === pi ? (
            <Fragment key={p.id}>
              <span className={s.navPart}>Part {p.order}</span>
              <div className={s.pills}>
                {qs.map(({ q }) => (
                  <button key={q.id} type="button" className={`${s.pill} ${q.number >= 10 ? s.pillWide : ''} ${cur === q.id ? s.pillOn : ''} ${done(q.id) ? s.pillDone : ''}`} onClick={() => go(q.id)} aria-label={`Câu ${q.number}${done(q.id) ? ' (đã trả lời)' : ''}`} aria-current={cur === q.id ? 'true' : undefined}>
                    {q.number}
                  </button>
                ))}
              </div>
            </Fragment>
          ) : (
            <button key={p.id} type="button" className={`${s.navPart} ${s.navPartOther}`} onClick={() => (void flush(), setPi(i), setCur(null))}>Part {p.order}</button>
          ),
        )}
      </nav>
    </div>
  );
}
