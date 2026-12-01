'use client';
/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AccountShell } from '@/components/account/AccountShell';
import { Button } from '@/components/Button';
import { Dropdown } from '@/components/m5/Dropdown';
import { StateInner } from '@/components/state/StateScreen';
import { api } from '@/lib/api';
import s from './page.module.css';

type Skill = 'LISTENING' | 'READING' | 'WRITING' | 'SPEAKING';
type Range = '7d' | '30d' | '90d';
interface Dash {
  has_data: boolean;
  summary: { total_attempts: number; total_delta: number; avg_band: number | null; avg_delta: number | null; best_band: number | null; best_delta: number | null };
  progress: { range: Range; points: { label: string; from: string; to: string; band: number | null }[] };
  by_skill: Record<Skill | 'OVERALL', number | null>;
  analysis: { overall: number | null; strengths: Skill[]; improvements: { skill: Skill; tips: string[] }[] };
  goal: { target_band: string; progress_percent: number | null } | null;
  recommendation: { exam_id: string; skill: Skill; title: string; topic: string; cover_url: string | null } | null;
}

const SKILLS: Skill[] = ['LISTENING', 'READING', 'WRITING', 'SPEAKING'];
const EN: Record<Skill, string> = { LISTENING: 'Listening', READING: 'Reading', WRITING: 'Writing', SPEAKING: 'Speaking' };
const COLOR: Record<Skill, string> = { LISTENING: '#1fb8e6', READING: '#166534', WRITING: '#d97706', SPEAKING: '#9f1239' };
const ICON: Record<Skill, [string, number, number]> = { LISTENING: ['d-listening', 12.283, 14.155], READING: ['d-reading', 16, 16], WRITING: ['d-writing', 13.997, 14.002], SPEAKING: ['d-speaking', 14, 14] };
const SKILL_OPTS = [['ALL', 'Tất cả'], ['LISTENING', 'Listening'], ['READING', 'Reading'], ['WRITING', 'Writing'], ['SPEAKING', 'Speaking']] as const;
const RANGE_OPTS = [['7d', '7 ngày'], ['30d', '30 ngày'], ['90d', '90 ngày']] as const;
const b1 = (v: number | null) => (v === null ? '--' : v.toFixed(1));

/** Dòng "↑ +2 so với kỳ trước" của thẻ số liệu (ý 1: so với kỳ liền trước cùng độ dài). */
function Delta({ v, band }: { v: number | null; band?: boolean }) {
  if (v === null) return <p className={s.kpiNote}>Chưa có dữ liệu kỳ trước</p>;
  const txt = band ? Math.abs(v).toFixed(1) : String(Math.abs(v));
  return (
    <p className={s.kpiNote}>
      <span className={v > 0 ? s.up : v < 0 ? s.down : undefined}>{v > 0 ? `↑ +${txt}` : v < 0 ? `↓ −${txt}` : '→ 0'}</span> so với kỳ trước
    </p>
  );
}

function Kpi({ icon, iw, ih, label, value, note }: { icon: string; iw: number; ih: number; label: string; value: string; note: React.ReactNode }) {
  return (
    <div className={s.kpi}>
      <span className={s.kpiIcon}><img src={`/figma/m5/${icon}.svg`} alt="" width={iw} height={ih} /></span>
      <div className={s.kpiText}>
        <p className={s.kpiLabel}>{label}</p>
        <p className={s.kpiValue}>{value}</p>
        {note}
      </div>
    </div>
  );
}

/** Vòng band của một kỹ năng (64 px): nền #d9d9d9, cung màu kỹ năng theo band/9, bắt đầu ở đỉnh, chạy theo chiều kim đồng hồ. */
function Ring({ skill, band }: { skill: Skill; band: number | null }) {
  const r = 30.08;
  const c = 2 * Math.PI * r;
  const [icon, w, h] = ICON[skill];
  return (
    <div className={s.skill}>
      <div className={s.ring}>
        <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden>
          <circle cx="32" cy="32" r={r} fill="none" stroke="#d9d9d9" strokeWidth="3.84" />
          {band !== null && <circle cx="32" cy="32" r={r} fill="none" stroke={COLOR[skill]} strokeWidth="3.84" strokeDasharray={`${(band / 9) * c} ${c}`} transform="rotate(-90 32 32)" />}
        </svg>
        <span><b>{b1(band)}</b><small>/9.0</small></span>
      </div>
      <p className={s.skillName} style={{ color: COLOR[skill] }}><img src={`/figma/m5/${icon}.svg`} alt="" width={w} height={h} />{EN[skill]}</p>
    </div>
  );
}

/**
 * Biểu đồ "Tiến độ học tập": trục band theo đúng mốc của Figma (9, 8, 6, 4, 2, 0 cách đều 41 px — mỗi đoạn tuyến tính),
 * đường đỏ #ff0000 dày 3, vùng tô gradient #ff7676 50% → 0, điểm 8 px kèm nhãn band.
 */
function Chart({ points }: { points: Dash['progress']['points'] }) {
  const TICKS = [9, 8, 6, 4, 2, 0];
  const y = (b: number) => {
    for (let i = 0; i < TICKS.length - 1; i++) {
      const [hi, lo] = [TICKS[i], TICKS[i + 1]];
      if (b <= hi && b >= lo) return i * 41 + ((hi - b) / (hi - lo)) * 41;
    }
    return b > 9 ? 0 : 205;
  };
  const n = points.length;
  const x = (i: number) => (n === 1 ? 415.5 : 46.5 + (i * 738) / (n - 1));
  const pts = points.map((p, i) => (p.band === null ? null : { x: x(i), y: y(p.band), band: p.band, i })).filter((p): p is { x: number; y: number; band: number; i: number } => p !== null);
  const line = pts.map((p, k) => `${k ? 'L' : 'M'}${p.x},${p.y}`).join(' ');
  const area = pts.length ? `${line} L${pts[pts.length - 1].x},205 L${pts[0].x},205 Z` : '';
  const showVal = n <= 13;
  const every = n <= 13 ? 1 : 5;
  return (
    <div className={s.chart}>
      <div className={s.yAxis} aria-hidden>{TICKS.map((t) => <span key={t}>{t}</span>)}</div>
      <svg className={s.plot} width="856" height="205" viewBox="0 0 856 205" overflow="visible" role="img" aria-label={`Band theo thời gian: ${points.map((p) => `${p.label} ${p.band ?? 'không có bài'}`).join(', ')}`}>
        <defs>
          <linearGradient id="dashArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ff7676" stopOpacity="0.5" />
            <stop offset="1" stopColor="#ff7676" stopOpacity="0" />
          </linearGradient>
        </defs>
        {TICKS.map((_, i) => <line key={i} x1="0" x2="856" y1={i * 41 + 0.5} y2={i * 41 + 0.5} stroke="#cacaca" />)}
        <line x1="0.5" x2="0.5" y1="0" y2="205" stroke="#cacaca" />
        {points.map((_, i) => (i > 0 ? <line key={i} x1={x(i)} x2={x(i)} y1="0" y2="205" stroke="#cacaca" strokeOpacity="0.3" /> : null))}
        {area && <path d={area} fill="url(#dashArea)" />}
        {pts.length > 1 && <path d={line} fill="none" stroke="#ff0000" strokeWidth="3" />}
        {pts.map((p) => (
          <g key={p.i}>
            <title>{`${points[p.i].label}: ${p.band.toFixed(1)}`}</title>
            <circle cx={p.x} cy={p.y} r="4" fill="#ff0000" />
            {showVal && <text x={p.x} y={p.y - 9} textAnchor="middle" className={s.ptLabel}>{p.band.toFixed(1)}</text>}
          </g>
        ))}
      </svg>
      <div className={s.xAxis} aria-hidden>
        {points.map((p, i) => (i % every === 0 || i === n - 1 ? <span key={i} style={{ left: 149 + x(i) }}>{p.label}</span> : null))}
      </div>
    </div>
  );
}

/** SCR24 · Dashboard tiến độ (278:1000) và trạng thái trống (271:850). */
export default function ProgressDashboard() {
  const [skill, setSkill] = useState<'ALL' | Skill>('ALL');
  const [range, setRange] = useState<Range>('30d');
  const [chartRange, setChartRange] = useState<Range>('7d');
  const [d, setD] = useState<Dash | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');

  useEffect(() => {
    let off = false;
    api<Dash>(`/me/dashboard?skill=${skill}&range=${range}&chart_range=${chartRange}`)
      .then((x) => !off && (setD(x), setState('ok')))
      .catch(() => !off && setState('error'));
    return () => {
      off = true;
    };
  }, [skill, range, chartRange]);

  if (state !== 'ok' || !d) return <AccountShell><StateInner kind={state === 'error' ? 'error' : 'loading'} /></AccountShell>;

  if (!d.has_data) {
    return (
      <AccountShell>
        <div className={`${s.board} ${s.boardEmpty}`}>
          <div className={s.kpis} style={{ marginTop: 68 }}>
            <Kpi icon="d-book" iw={50} ih={50} label="Tổng bài đã làm" value="0" note={<p className={s.kpiNote}>Bắt đầu làm bài thi thử ngay!</p>} />
            <Kpi icon="d-scale" iw={44} ih={44} label="Điểm trung bình" value="--" note={<p className={s.kpiNote}>Chưa có dữ liệu</p>} />
            <Kpi icon="d-trophy" iw={50} ih={50} label="Điểm cao nhất" value="--" note={<p className={s.kpiNote}>Chưa có dữ liệu</p>} />
          </div>
          <div className={s.empty}>
            <img src="/figma/m5/d-empty.svg" alt="" width={80} height={80} />
            <h2>Bạn chưa có dữ liệu học tập</h2>
            <p>Hãy làm bài thi thử để xem tiến độ của mình!</p>
            <Link href="/thi-thu/" className={s.emptyBtn}>Làm bài thi thử ngay →</Link>
          </div>
        </div>
      </AccountShell>
    );
  }

  const sum = d.summary;
  const rec = d.recommendation;
  return (
    <AccountShell>
      <div className={s.board}>
        <div className={s.filters}>
          <div className={s.filter}>
            <span className={s.filterLabel}><img src="/figma/m5/d-filter.svg" alt="" width={25} height={28} />Lọc theo</span>
            <Dropdown label="Lọc theo kỹ năng" value={skill} options={SKILL_OPTS} onChange={setSkill} width={184} />
          </div>
          <div className={s.filter}>
            <span className={s.filterLabel}><img src="/figma/m5/d-calendar.svg" alt="" width={25} height={25} />Thời gian</span>
            <Dropdown label="Thời gian" value={range} options={RANGE_OPTS} onChange={setRange} width={172} />
          </div>
        </div>

        <div className={s.kpis}>
          <Kpi icon="d-book" iw={50} ih={50} label="Tổng bài đã làm" value={String(sum.total_attempts)} note={<Delta v={sum.total_delta} />} />
          <Kpi icon="d-scale" iw={44} ih={44} label="Điểm trung bình" value={b1(sum.avg_band)} note={sum.avg_band === null ? <p className={s.kpiNote}>Chưa có dữ liệu</p> : <Delta v={sum.avg_delta} band />} />
          <Kpi icon="d-trophy" iw={50} ih={50} label="Điểm cao nhất" value={b1(sum.best_band)} note={sum.best_band === null ? <p className={s.kpiNote}>Chưa có dữ liệu</p> : <Delta v={sum.best_delta} band />} />
        </div>

        <div className={s.chartHead}>
          <h2><img src="/figma/m5/d-chart.svg" alt="" width={30} height={30} />Tiến độ học tập</h2>
          <div className={s.seg} role="tablist" aria-label="Khoảng thời gian của biểu đồ">
            {RANGE_OPTS.map(([v, t]) => (
              <button key={v} type="button" role="tab" aria-selected={chartRange === v} className={chartRange === v ? s.segOn : undefined} onClick={() => setChartRange(v)}>{t}</button>
            ))}
          </div>
        </div>
        <Chart points={d.progress.points} />

        <div className={s.row2}>
          <section className={s.card}>
            <h2 className={s.cardTitle}><img src="/figma/m5/d-chart.svg" alt="" width={30} height={30} />Kết quả theo kỹ năng</h2>
            <div className={s.skills}>{SKILLS.map((k) => <Ring key={k} skill={k} band={d.by_skill[k]} />)}</div>
          </section>
          <section className={`${s.card} ${s.analysis}`}>
            <h2 className={s.cardTitle}><img src="/figma/m5/d-bulb.svg" alt="" width={20} height={30} />Phân tích kỹ năng</h2>
            <div className={s.anRow}>
              <div className={s.strong}>
                <h3>Điểm mạnh</h3>
                {d.analysis.strengths.length ? d.analysis.strengths.map((k) => <p key={k}><img src="/figma/m5/d-check.svg" alt="" width={15} height={15} />{EN[k]}</p>) : <p className={s.none}>Chưa đủ dữ liệu</p>}
              </div>
              <span className={s.divider} aria-hidden />
              <div className={s.weak}>
                <h3>Điểm cần cải thiện</h3>
                {d.analysis.improvements.length ? d.analysis.improvements.map((x) => (
                  <div key={x.skill} className={s.weakItem}>
                    <p><img src="/figma/m5/d-warning.svg" alt="" width={16} height={16} />{EN[x.skill]}</p>
                    {x.tips.length > 0 && <ul>{x.tips.map((t) => <li key={t}>{t}</li>)}</ul>}
                  </div>
                )) : <p className={s.none}>Không có kỹ năng nào thấp hơn Overall</p>}
              </div>
              <div className={s.overall} aria-label={`Overall ${b1(d.analysis.overall)}`}>
                <svg width="76" height="76" viewBox="0 0 76 76" aria-hidden>
                  <defs>
                    <linearGradient id="dashOverall" x1="67.5" y1="4" x2="14.5" y2="72" gradientUnits="userSpaceOnUse">
                      <stop stopColor="#800000" />
                      <stop offset="1" stopColor="#f97316" />
                    </linearGradient>
                  </defs>
                  <circle cx="38" cy="38" r="34.58" fill="none" stroke="url(#dashOverall)" strokeWidth="6.84" />
                </svg>
                <span><small>Overall</small><b>{b1(d.analysis.overall)}</b></span>
              </div>
            </div>
          </section>
        </div>

        <div className={s.row3}>
          <section className={`${s.card} ${s.rec}`}>
            <h2 className={s.cardTitle}><img src="/figma/m5/d-target.svg" alt="" width={25} height={25} />Gợi ý luyện tập</h2>
            {rec ? (
              <div className={s.recBody}>
                <img className={s.cover} src={rec.cover_url ?? '/figma/m5/d-cover.jpg'} alt="" width={100} height={130} />
                <div className={s.recText}>
                  <div>
                    <p className={s.recTitle}>{rec.title}</p>
                    <p>Chủ đề: {rec.topic}</p>
                    <p>Thực hành với đề bài mới nhất!</p>
                  </div>
                  <Link href={`/thi-thu/${encodeURIComponent(rec.exam_id)}/`}><Button size="S" tabIndex={-1}>Bắt đầu ngay</Button></Link>
                </div>
              </div>
            ) : <p className={s.none}>Bạn đã làm hết các đề hiện có. Hãy quay lại khi có đề mới!</p>}
          </section>
          <section className={`${s.card} ${s.goal}`}>
            <h2 className={s.cardTitle}><img src="/figma/m5/d-trophy-sm.svg" alt="" width={25} height={25} />Mục tiêu của bạn</h2>
            <div className={s.goalBody}>
              <p className={s.goalText}>{d.goal ? `Đạt band ${d.goal.target_band} trong kỳ thi IELTS` : 'Bạn chưa đặt mục tiêu học tập'}</p>
              <div className={s.goalBar}>
                <span className={s.track} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={d.goal?.progress_percent ?? 0} aria-label="Tiến độ mục tiêu">
                  <i style={{ width: `${d.goal?.progress_percent ?? 0}%` }} />
                </span>
                <b>{d.goal?.progress_percent === null || !d.goal ? '--' : `${d.goal.progress_percent}%`}</b>
              </div>
            </div>
            <Link href="/tai-khoan/muc-tieu/" className={s.goalBtn}>Chỉnh sửa mục tiêu</Link>
          </section>
        </div>
      </div>
    </AccountShell>
  );
}
