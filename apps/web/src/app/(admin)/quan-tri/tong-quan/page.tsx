'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { showActionError } from '@/components/GlobalToasts';
import a from '@/components/m5/AdminPage.module.css';
import { AiPanel, KpiCards, learnerRows, RankTable, SKILL_SERIES, StackedBars } from '@/components/m5/Reports';
import r from '@/components/m5/Reports.module.css';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { downloadXlsx, num, type AiStatus, type Kpi, type SeriesPoint, type TopLearner } from '@/lib/m5';
import s from './page.module.css';

interface Overview {
  kpis: Record<'new_users' | 'active_users' | 'attempts' | 'visits' | 'ai_graded', Kpi>;
  series: { points: SeriesPoint[] };
  ai: AiStatus;
  top_learners: TopLearner[];
  todo: { pending_reviews: number; open_reports: number; ai_failed: number };
}

/**
 * SCR46 · Tổng quan (2029:3211): KPI hôm nay so với hôm qua, 8 tuần gần nhất, top 5 người học (30 ngày),
 * "Việc cần xử lý" theo phạm vi quyền. Dòng "Yêu cầu lên Contributor" được thay bằng "Bài chấm AI lỗi" (ý 13).
 */
export default function AdminOverview() {
  const { me } = useAuth();
  const [d, setD] = useState<Overview | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    api<Overview>('/admin/overview').then((x) => (setD(x), setState('ok'))).catch(() => setState('error'));
  }, []);
  const exportXlsx = async () => {
    setExporting(true);
    try {
      await downloadXlsx('/admin/reports/overview/export');
    } catch {
      showActionError();
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className={a.body}>
      <div className={`${a.head} ${s.head}`}>
        <p className={a.crumb}>Tổng quan</p>
        <div className={a.titleRow}>
          <div>
            <h1 className={a.title}>Tổng quan</h1>
            <p className={a.desc}>Tình hình hệ thống hôm nay và các việc cần xử lý. Bấm vào từng mục để đi tới màn chi tiết.</p>
          </div>
          {me?.role === 'ADMIN' && <button type="button" className={a.export} onClick={() => void exportXlsx()} disabled={exporting}>{exporting ? 'Đang xuất…' : 'Xuất báo cáo'}</button>}
        </div>
      </div>
      <h2 className={r.section}>Hôm nay</h2>
      {state === 'error' && <p className={a.state}>Không tải được dữ liệu. Vui lòng thử lại.</p>}
      {state === 'loading' && <p className={a.state}>Đang tải…</p>}
      {d && (
        <>
          <KpiCards compare="hôm qua" items={[['Người dùng mới hôm nay', d.kpis.new_users], ['Người dùng hoạt động', d.kpis.active_users], ['Bài nộp hôm nay', d.kpis.attempts], ['Lượt truy cập', d.kpis.visits], ['Bài chấm bởi AI', d.kpis.ai_graded]]} />
          <div className={r.row}>
            <section className={`${r.card} ${r.chart}`}>
              <h2>Bài nộp theo tuần</h2>
              <StackedBars points={d.series.points} series={SKILL_SERIES} />
            </section>
            <AiPanel ai={d.ai} />
          </div>
          <div className={r.row}>
            <RankTable title="Top 5 người có thành tích tốt" cols={['Người dùng', 'Đã làm', 'Tỷ lệ hoàn thành']} rows={learnerRows(d.top_learners)} />
            <section className={`${r.card} ${r.side}`}>
              <h2>Việc cần xử lý</h2>
              <div className={s.list}>
                <Link href="/quan-tri/noi-dung/hang-cho/" className={s.item}><b>Nội dung chờ duyệt</b><span>{num(d.todo.pending_reviews)}</span></Link>
                <Link href="/quan-tri/noi-dung/bao-cao-vi-pham/" className={s.item}><b>Báo cáo vi phạm mới</b><span>{num(d.todo.open_reports)}</span></Link>
                <Link href="/quan-tri/bai-thi/?status=AI_FAILED" className={s.item}><b>Bài chấm AI lỗi</b><span>{num(d.todo.ai_failed)}</span></Link>
              </div>
              <Link href="/quan-tri/noi-dung/hang-cho/" className={r.more}>Mở hàng chờ duyệt ›</Link>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
