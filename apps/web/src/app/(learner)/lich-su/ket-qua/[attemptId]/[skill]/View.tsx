'use client';
import { usePathSegment } from '@/lib/route';
import { useEffect, useState } from 'react';
import { StateInner } from '@/components/state/StateScreen';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fmtBand, type AttemptResult, type ResultQ, type SkillResult } from '@/lib/attempt';
import type { Skill } from '@/lib/exams';
import { SpeakingPlayer } from './SpeakingPlayer';
import s from './page.module.css';

/* eslint-disable @next/next/no-img-element */
/** Tiêu chí Writing: [khóa, nhãn Task 1, nhãn Task 2]. */
const CRIT = [['task', 'Task Achievement', 'Task Response'], ['coherence', 'Coherence & Cohesion', 'Coherence & Cohesion'], ['lexical', 'Lexical Resource', 'Lexical Resource'], ['grammar', 'Grammar', 'Grammar']] as const;
const SKILLS: Skill[] = ['LISTENING', 'READING', 'WRITING', 'SPEAKING'];
const vn = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' }) : '—');
const mmss = (sec: number | null) => (sec === null ? '—' : `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`);
const ans = (v: string | string[] | null) => (v === null || (Array.isArray(v) && !v.length) || v === '' ? '(bỏ trống)' : Array.isArray(v) ? v.join(', ') : v);

/** Vòng tròn 160px (Figma Ellipse 24 + cung Ellipse 25): cung thể hiện tỉ lệ. */
function Ring({ ratio, icon, label, value }: { ratio: number; icon: string; label: string; value: string }) {
  const c = 2 * Math.PI * 75;
  const r = Math.max(0, Math.min(1, ratio));
  return (
    <div className={s.ring}>
      <svg viewBox="0 0 160 160" width={160} height={160} aria-hidden="true">
        <circle cx="80" cy="80" r="76" fill="#fff" stroke="#E2E8F0" strokeWidth="8" />
        <circle cx="80" cy="80" r="75" fill="none" stroke="#26B3CC" strokeWidth="10" strokeDasharray={`${c * r} ${c}`} transform="rotate(-90 80 80)" />
      </svg>
      <div className={s.ringIn}>
        <img src={icon} alt="" width={25} height={25} />
        <b>{label}</b>
        <span>{value}</span>
      </div>
    </div>
  );
}

function Band({ value, label }: { value: string; label?: string }) {
  return (
    <div className={s.bandCol}>
      {label && <p className={s.bandLabel}>{label}</p>}
      <div className={s.band}>
        <img src="/figma/m1/d-band.svg" alt="" width={160} height={160} />
        <span>{value}</span>
      </div>
    </div>
  );
}

function H({ icon, size, children }: { icon: string; size: number; children: string }) {
  return (
    <h2 className={s.h}>
      <img src={icon} alt="" width={size} height={size} />
      {children}
    </h2>
  );
}

function QRow({ q }: { q: ResultQ }) {
  return (
    <li className={s.qRow}>
      <span className={s.qNum}>{q.number}</span>
      <span className={q.correct ? s.ok : s.bad}>{ans(q.your_answer)} {q.correct ? '✓' : '✗'}</span>
      <span className={s.key}>Đáp án: <b>{q.accepted?.length ? q.accepted.join(' / ') : ans(q.correct_answer)}</b></span>
    </li>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <>
      <p className={s.listTitle}>{title}</p>
      <ul className={s.list}>{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
    </>
  );
}

/** SCR25 · Xem kết quả bài làm theo kỹ năng (245:396 L/R · 249:422 / 249:528 Writing · 251:706 / 251:837 Speaking). */
export default function SkillResultPageView() {
  const attemptId = usePathSegment(2);
  const skill = usePathSegment(3);
  const sk = skill.toUpperCase() as Skill;
  const { me } = useAuth();
  const [r, setR] = useState<AttemptResult | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'not-found' | 'error'>('loading');

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      try {
        const x = await api<AttemptResult>(`/attempts/${encodeURIComponent(attemptId)}/result`);
        if (!alive) return;
        setR(x);
        setState('ok');
        if (x.status === 'GRADING') timer = setTimeout(load, 5000);
      } catch (e) {
        if (alive) setState(e instanceof ApiError && e.status === 404 ? 'not-found' : 'error');
      }
    };
    void load();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [attemptId]);

  if (state === 'loading') return <StateInner kind="loading" />;
  const k: SkillResult | undefined = r?.skills.find((x) => x.skill === sk);
  if (state !== 'ok' || !r || !SKILLS.includes(sk) || !k) return <StateInner kind={state === 'error' ? 'error' : 'not-found'} />;
  const pending = !k.graded ? (r.status === 'AI_FAILED' ? 'Lỗi chấm AI — đang chờ chấm lại' : 'Đang chấm bằng AI…') : null;
  const fb = k.feedback ?? {};

  return (
    <div className={s.page}>
      <section className={s.hero}>
        {r.exam.cover_url ? <img src={r.exam.cover_url} alt="" className={s.cover} /> : <div className={s.cover} />}
        <div className={s.info}>
          <h1>{r.exam.title}</h1>
          <p className={s.row}>
            <span className={s.rate}>{r.exam.rating_avg?.toFixed(1) ?? '0.0'}</span>
            <span className={s.stars} style={{ ['--p' as string]: `${((r.exam.rating_avg ?? 0) / 5) * 100}%` }} aria-hidden="true" />
            ({r.exam.rating_count.toLocaleString('vi-VN')} đánh giá)
          </p>
          <p className={s.row}><img src="/figma/m1/d-cal.svg" alt="" width={16} height={18} className={s.cal} />Đăng ngày: <b>{vn(r.exam.published_at)}</b></p>
          <p className={s.row}><img src="/figma/m1/d-thunder.svg" alt="" width={20} height={20} />Số lượt làm bài thi: <b>{r.exam.attempt_count.toLocaleString('en-US')}</b></p>
        </div>
      </section>

      <section className={s.result}>
        <div className={s.who}>
          {me?.avatar_url ? <img src={me.avatar_url} alt="" className={s.avatar} /> : <span className={s.avatar} aria-hidden="true">{(me?.display_name ?? '?').slice(0, 1).toUpperCase()}</span>}
          <p>{me?.display_name}</p>
        </div>
        <h2 className={s.kq}>Kết quả</h2>
        {sk === 'LISTENING' || sk === 'READING' ? (
          <div className={s.rings}>
            <Ring ratio={k.total ? (k.correct ?? 0) / k.total : 0} icon="/figma/m1/d-check.svg" label="Đáp án đúng" value={`${k.correct ?? 0}/${k.total ?? 0}`} />
            <Band value={fmtBand(k.band)} />
            {/* Bài không giới hạn thời gian: không vẽ vòng và không hiện thời gian (chủ dự án, vòng 21). */}
            {r.time_limit_seconds ? <Ring ratio={r.duration_seconds !== null ? r.duration_seconds / r.time_limit_seconds : 0} icon="/figma/m1/d-clock.svg" label="Thời gian làm bài" value={mmss(r.duration_seconds)} /> : null}
          </div>
        ) : (
          <Band value={pending ? '…' : fmtBand(k.band)} />
        )}
        {sk === 'WRITING' && (k.tasks?.length ?? 0) > 1 && (
          <div className={s.subBands}>{k.tasks!.map((t) => <Band key={t.task_id} label={`TASK ${t.order}`} value={fmtBand(t.band)} />)}</div>
        )}
        {sk === 'SPEAKING' && (k.parts?.length ?? 0) > 1 && (
          <div className={s.subBands}>{k.parts!.map((p) => <Band key={p.order} label={`PART ${p.order}`} value={fmtBand(p.band ?? null)} />)}</div>
        )}
      </section>

      <div className={s.body}>
        <H icon="/figma/m1/d-puzzle.svg" size={30}>Answer</H>

        {(sk === 'LISTENING' || sk === 'READING') &&
          (k.parts ?? []).map((p) => {
            const qs = p.questions;
            const half = Math.ceil(qs.length / 2);
            return (
              <section key={p.order} className={s.part}>
                <h3 className={s.partTitle}>Part {p.order}: Question {qs[0]?.number}-{qs[qs.length - 1]?.number}</h3>
                <div className={s.pair}>
                  <ul className={s.ansBox}>{qs.slice(0, half).map((q) => <QRow key={q.number} q={q} />)}</ul>
                  <ul className={s.ansBox}>{qs.slice(half).map((q) => <QRow key={q.number} q={q} />)}</ul>
                </div>
              </section>
            );
          })}

        {sk === 'WRITING' &&
          (k.tasks ?? []).map((t) => (
            <section key={t.task_id} className={s.task}>
              {(k.tasks?.length ?? 0) > 1 && <h3 className={s.partTitle}>Task {t.order}</h3>}
              <div className={s.box}><p className={s.essay}>{t.text || '(Không có bài viết)'}</p></div>
              {t.criteria && (
                <>
                  {/* Bảng tiêu chí theo khung 302:777 (chủ dự án đồng ý đưa vào SCR25 của đề thi, vòng 21). */}
                  <H icon="/figma/m1/d-criteria.svg" size={40}>Criteria-based assessment</H>
                  <div className={s.crit}>
                    <div><b>Criteria</b>{CRIT.map(([key, l1, l2]) => <span key={key}>{t.order === 1 ? l1 : l2}</span>)}</div>
                    <div><b>Band</b>{CRIT.map(([key]) => <span key={key}>{fmtBand(t.criteria?.[key]?.band)}</span>)}</div>
                  </div>
                </>
              )}
              <H icon="/figma/m1/d-comment.svg" size={40}>Comment</H>
              <div className={s.box}>
                {pending ? <p className={s.wait}>{pending}</p> : (
                  <>
                    <List title="Điểm mạnh" items={t.strengths} />
                    <List title="Điểm cần cải thiện" items={t.improvements} />
                  </>
                )}
              </div>
              <H icon="/figma/m1/d-idea.svg" size={35}>Practice Suggestions</H>
              <div className={s.box}>{pending ? <p className={s.wait}>{pending}</p> : <ul className={s.list}>{t.suggestions.map((x, i) => <li key={i}>{x}</li>)}</ul>}</div>
            </section>
          ))}

        {sk === 'SPEAKING' && (
          <>
            {(k.parts ?? []).map((p) => (
              <section key={p.order} className={s.spPart}>
                <h3 className={s.spTitle}>{p.title || `Part ${p.order}`}</h3>
                {p.questions.map((q, i) => <SpeakingPlayer key={q.number} label={`Câu hỏi ${i + 1}`} url={q.audio_url ?? null} ms={q.duration_ms ?? 0} />)}
              </section>
            ))}
            <H icon="/figma/m1/d-comment.svg" size={40}>Comment</H>
            <div className={s.box}>
              {pending ? <p className={s.wait}>{pending}</p> : (
                <>
                  {fb.comment && <p className={s.essay}>{fb.comment}</p>}
                  <List title="Điểm mạnh" items={fb.strengths ?? []} />
                  <List title="Điểm cần cải thiện" items={fb.improvements ?? []} />
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
