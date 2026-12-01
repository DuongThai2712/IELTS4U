'use client';
/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { DateRangePicker, vnDate } from '@/app/(learner)/lich-su/DateRangePicker';
import { useAuth } from '@/lib/auth';
import { ago, num, SKILL_VI, type AiStatus, type Kpi, type SeriesPoint, type Skill, type TopLearner } from '@/lib/m5';
import a from './AdminPage.module.css';
import s from './Reports.module.css';

/** Tab báo cáo (sub-tabs 362:4687). Tab Nhật ký chỉ Admin thấy (ý 14). */
export function ReportTabs() {
  const path = (usePathname() ?? '').replace(/\/+$/, '');
  const { me } = useAuth();
  const tabs: [string, string][] = [['/quan-tri/bao-cao/he-thong', 'Hệ thống'], ['/quan-tri/bao-cao/dong-gop', 'Nội dung đóng góp']];
  if (me?.role === 'ADMIN') tabs.push(['/quan-tri/bao-cao/nhat-ky', 'Nhật ký hoạt động']);
  return (
    <nav className={s.tabs} aria-label="Loại báo cáo">
      {tabs.map(([href, t]) => <Link key={href} href={`${href}/`} aria-current={path === href ? 'page' : undefined}>{t}</Link>)}
    </nav>
  );
}

export interface RangeValue { range: '7d' | '30d' | '90d' | 'custom'; from?: string; to?: string }
export const rangeQuery = (r: RangeValue) => `range=${r.range}${r.range === 'custom' ? `&from=${r.from}&to=${r.to}` : ''}`;

/** "Khoảng thời gian": 7 ngày · 30 ngày · 90 ngày · Tùy chọn (Tùy chọn mở lịch DD08). */
export function RangeFilter({ value, onChange }: { value: RangeValue; onChange: (v: RangeValue) => void }) {
  const [picker, setPicker] = useState(false);
  const opts: [RangeValue['range'], string][] = [['7d', '7 ngày'], ['30d', '30 ngày'], ['90d', '90 ngày'], ['custom', value.range === 'custom' && value.from ? `${vnDate(value.from).slice(0, 5)} – ${vnDate(value.to ?? value.from).slice(0, 5)}` : 'Tùy chọn']];
  return (
    <div className={s.rangeCol}>
      <span>Khoảng thời gian</span>
      <div className={s.range} role="group" aria-label="Khoảng thời gian">
        {opts.map(([k, t]) => (
          <button key={k} type="button" aria-pressed={value.range === k} onClick={() => (k === 'custom' ? setPicker(true) : onChange({ range: k }))}>{t}</button>
        ))}
      </div>
      {picker && (
        <div className={s.picker}>
          <DateRangePicker
            value={{ from: value.from ?? null, to: value.to ?? null }}
            onClose={() => setPicker(false)}
            onApply={(r) => {
              setPicker(false);
              onChange(r.from ? { range: 'custom', from: r.from, to: r.to ?? r.from } : { range: '30d' });
            }}
          />
        </div>
      )}
    </div>
  );
}

export function ResetButton({ onClick }: { onClick: () => void }) {
  return <button type="button" className={s.reset} onClick={onClick}><img src="/figma/m2/c-reset.svg" alt="" width={16} height={16} />Đặt lại</button>;
}

/** Thẻ chỉ số (362:4715): nhãn 14 #8a8980, số Bold 30, nhãn "▲ 16% so với kỳ trước" (xanh: tăng, đỏ: giảm). */
export function KpiCards({ items, compare = 'kỳ trước' }: { items: [string, Kpi | { value: string; delta_percent: null }][]; compare?: string }) {
  return (
    <div className={s.kpis}>
      {items.map(([label, k]) => (
        <div key={label} className={s.kpi}>
          <p>{label}</p>
          <div className={s.kpiVal}>
            <b>{typeof k.value === 'number' ? num(k.value) : k.value}</b>
            {k.delta_percent !== null && (
              <span className={k.delta_percent < 0 ? s.down : s.up}>{k.delta_percent < 0 ? '▼' : '▲'} {Math.abs(k.delta_percent)}% so với {compare}</span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Biểu đồ cột chồng (362:4757): trục 4 mốc (0 → max chia đều), lưới #f1e7d5, cột 52 px, nhãn cột 12 #8a8980.
 * Rê chuột lên cột để xem số liệu và khoảng ngày.
 */
export function StackedBars({ points, series }: { points: SeriesPoint[]; series: { key: string; label: string; color: string }[] }) {
  const totals = points.map((p) => series.reduce((t, x) => t + Number(p[x.key] ?? 0), 0));
  const top = Math.max(...totals, 1);
  const step = Math.max(1, Math.ceil(top / 3 / (top > 30 ? 10 : 1)) * (top > 30 ? 10 : 1));
  const max = step * 3;
  const n = points.length;
  const gap = Math.min(90, 720 / n);
  const bw = Math.min(52, gap * 0.6);
  const x0 = 50 + (754 - n * gap) / 2;
  const H = 180;
  return (
    <div className={s.bars}>
      <div className={s.legend}>{series.map((x) => <span key={x.key}><i style={{ background: x.color }} />{x.label}</span>)}</div>
      <svg width="824" height="236" viewBox="0 0 824 236" role="img" aria-label={points.map((p, i) => `${p.label}: ${totals[i]}`).join(', ')}>
        {[0, 1, 2, 3].map((k) => (
          <g key={k}>
            <line x1="30" x2="804" y1={210 - k * 60 + 0.5} y2={210 - k * 60 + 0.5} stroke="#f1e7d5" />
            <text x="18" y={210 - k * 60 + 4} textAnchor="end" className={s.axis}>{step * k}</text>
          </g>
        ))}
        {points.map((p, i) => {
          let y = 210;
          const cx = x0 + i * gap + gap / 2;
          return (
            <g key={i}>
              <title>{`${p.label} (${vnDate(p.from)}${p.to !== p.from ? ` – ${vnDate(p.to)}` : ''}): ${series.map((x) => `${x.label} ${p[x.key]}`).join(', ')}`}</title>
              {series.map((x) => {
                const h = (Number(p[x.key] ?? 0) / max) * H;
                y -= h;
                return h > 0 ? <rect key={x.key} x={cx - bw / 2} y={y} width={bw} height={h} fill={x.color} /> : null;
              })}
              {(n <= 13 || i % Math.ceil(n / 13) === 0 || i === n - 1) && <text x={cx} y="230" textAnchor="middle" className={s.label}>{p.label}</text>}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** Thanh tỷ trọng (Phân bố theo loại / Chấm bài bằng AI): nhãn 14, "493 · 60%" SemiBold 13, thanh #db952d trên nền #eee8d6. */
export function ShareBars({ rows }: { rows: { label: string; count: number; percent: number }[] }) {
  return (
    <div className={s.shares}>
      {rows.map((r) => (
        <div key={r.label} className={s.share}>
          <div><span>{r.label}</span><b>{num(r.count)} · {r.percent}%</b></div>
          <i><em style={{ width: `${r.percent}%` }} /></i>
        </div>
      ))}
    </div>
  );
}

export function AiPanel({ ai }: { ai: AiStatus }) {
  return (
    <section className={`${s.card} ${s.ai}`}>
      <h2 className={s.aiTitle}>Chấm bài bằng AI (Nói và Viết)</h2>
      <p className={s.aiTotal}><b>{num(ai.total)}</b> <span>bài trong kỳ</span></p>
      <ShareBars rows={[{ label: 'Hoàn tất', ...ai.done }, { label: 'Đang xử lý', ...ai.processing }, { label: 'Gặp lỗi', ...ai.failed }]} />
      <Link href="/quan-tri/bai-thi/?status=AI_FAILED" className={s.link}>Xem các bài gặp lỗi ›</Link>
    </section>
  );
}

/** Bảng xếp hạng 5 dòng (Top 5 người học / Xếp hạng người đóng góp). */
export function RankTable({ title, rows, cols }: { title: string; cols: [string, string, string]; rows: { rank: number; name: string; count: number; percent: number | null; last: string | null }[] }) {
  return (
    <section className={`${a.panel} ${s.rank}`}>
      <h2 className={a.panelTitle}>{title}</h2>
      <div>
        <div className={s.rHead}><span className={s.c1}>#</span><span className={s.c2}>{cols[0]}</span><span className={s.c3}>{cols[1]}</span><span className={s.c4}>{cols[2]}</span><span>Hoạt động gần nhất</span></div>
        {rows.length === 0 && <p className={a.state}>Chưa có dữ liệu trong kỳ.</p>}
        {rows.map((r) => (
          <div key={r.rank} className={s.rRow}>
            <span className={`${s.c1} ${s.muted}`}>{r.rank}</span>
            <b className={s.c2}>{r.name}</b>
            <span className={s.c3}>{num(r.count)}</span>
            <span className={s.c4}>
              <i className={s.mini}><em style={{ width: `${r.percent ?? 0}%` }} /></i>
              {r.percent === null ? '—' : `${r.percent}%`}
            </span>
            <span className={s.muted}>{ago(r.last)}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

export const learnerRows = (list: TopLearner[]) => list.map((x) => ({ rank: x.rank, name: x.user.name, count: x.attempts, percent: x.completion_percent, last: x.last_active_at }));

export const SKILL_SERIES = [
  { key: 'LISTENING', label: 'Nghe', color: '#50e292' },
  { key: 'SPEAKING', label: 'Nói', color: '#af3526' },
  { key: 'READING', label: 'Đọc', color: '#e6c797' },
  { key: 'WRITING', label: 'Viết', color: '#a8d8f8' },
];

export const skillName = (k: string) => (k === 'ALL' ? '4 kĩ năng' : SKILL_VI[k as Skill] ?? k);
