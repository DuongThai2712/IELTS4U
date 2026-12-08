'use client';
import { useEffect, useState } from 'react';
import { showActionError } from '@/components/GlobalToasts';
import a from '@/components/m5/AdminPage.module.css';
import { AiPanel, KpiCards, learnerRows, rangeQuery, RangeFilter, RankTable, ReportTabs, ResetButton, skillName, SKILL_SERIES, StackedBars, type RangeValue } from '@/components/m5/Reports';
import r from '@/components/m5/Reports.module.css';
import s from './page.module.css';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { downloadXlsx, type AiStatus, type Kpi, type SeriesPoint, type TopLearner } from '@/lib/m5';

interface Sys {
  kpis: Record<'new_users' | 'active_users' | 'attempts' | 'visits' | 'ai_graded', Kpi>;
  series: { unit: 'day' | 'week'; points: SeriesPoint[] };
  ai: AiStatus;
  top_learners: TopLearner[];
  top_exams: { exam_id: string; title: string; skill: string; attempts: number; avg_band: number | null }[];
}

/** SCR28 · Báo cáo hệ thống (362:4604). */
export default function SystemReport() {
  const { me } = useAuth();
  const [range, setRange] = useState<RangeValue>({ range: '30d' });
  const [d, setD] = useState<Sys | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [more, setMore] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let off = false;
    setState('loading');
    api<Sys>(`/admin/reports/system?${rangeQuery(range)}`).then((x) => !off && (setD(x), setState('ok'))).catch(() => !off && setState('error'));
    return () => {
      off = true;
    };
  }, [range]);

  const exportXlsx = async () => {
    setExporting(true);
    try {
      await downloadXlsx(`/admin/reports/system/export?${rangeQuery(range)}`);
    } catch {
      showActionError();
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className={a.body}>
      <div className={a.head}>
        <p className={a.crumb}>Báo cáo/ Báo cáo hệ thống</p>
        <div className={a.titleRow}>
          <div>
            <h1 className={a.title}>Báo cáo hệ thống</h1>
            <p className={a.desc}>Người dùng, bài nộp, hoạt động chung của hệ thống.</p>
          </div>
          {me?.role === 'ADMIN' && <button type="button" className={a.export} onClick={() => void exportXlsx()} disabled={exporting}>{exporting ? 'Đang xuất…' : 'Xuất báo cáo'}</button>}
        </div>
        <ReportTabs />
        <div className={r.filters}>
          <RangeFilter value={range} onChange={setRange} />
          <ResetButton onClick={() => setRange({ range: '30d' })} />
        </div>
      </div>
      <h2 className={r.section}>Tổng quan trong kì</h2>
      {state === 'error' && <p className={a.state}>Không tải được báo cáo. Vui lòng thử lại.</p>}
      {state !== 'error' && !d && <p className={a.state}>Đang tải…</p>}
      {d && (
        <>
          <KpiCards items={[['Người dùng mới', d.kpis.new_users], ['Người dùng hoạt động', d.kpis.active_users], ['Bài nộp', d.kpis.attempts], ['Lượt truy cập', d.kpis.visits], ['Bài chấm bởi AI', d.kpis.ai_graded]]} />
          <div className={r.row}>
            <section className={`${r.card} ${r.chart}`}>
              <h2>Bài nộp theo {d.series.unit === 'day' ? 'ngày' : 'tuần'}</h2>
              <StackedBars points={d.series.points} series={SKILL_SERIES} />
            </section>
            <AiPanel ai={d.ai} />
          </div>
          <div className={r.row}>
            <RankTable title="Top 5 người có thành tích tốt" cols={['Người dùng', 'Đã làm', 'Tỷ lệ hoàn thành']} rows={learnerRows(d.top_learners)} />
            <section className={`${r.card} ${r.side}`}>
              <h2>Đề thi được làm nhiều nhất</h2>
              <div className={s.list}>
                {d.top_exams.length === 0 && <p className={a.state}>Chưa có bài nộp trong kỳ.</p>}
                {(more ? d.top_exams : d.top_exams.slice(0, 3)).map((x) => (
                  <div key={x.exam_id} className={s.item}>
                    <b className={s.t} title={x.title}>{x.title}</b><span className={s.k}>{skillName(x.skill)}</span><span className={s.n}>{x.attempts}</span><span>{x.avg_band === null ? '—' : x.avg_band.toFixed(1)}</span>
                  </div>
                ))}
              </div>
              {d.top_exams.length > 3 && <button type="button" className={r.more} onClick={() => setMore((m) => !m)} aria-expanded={more}>{more ? 'Thu gọn ‹' : 'Xem thêm ›'}</button>}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
