'use client';
/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { showActionError } from '@/components/GlobalToasts';
import f from '@/components/m2/Filters.module.css';
import a from '@/components/m5/AdminPage.module.css';
import { KpiCards, rangeQuery, RangeFilter, RankTable, ReportTabs, ResetButton, ShareBars, StackedBars, type RangeValue } from '@/components/m5/Reports';
import r from '@/components/m5/Reports.module.css';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { TYPE_LABEL, type ContentType } from '@/lib/content';
import { downloadXlsx, type SeriesPoint } from '@/lib/m5';
import s from './page.module.css';

interface Contrib {
  kpis: { submitted: number; pending: number; approved: number; rejected: number; approval_rate: number | null; avg_review_days: number | null };
  series: { unit: 'day' | 'week'; points: SeriesPoint[] };
  by_type: { type: ContentType; count: number; percent: number }[];
  ranking: { rank: number; user: { id: string; name: string }; sent: number; approval_rate: number | null; last_active_at: string | null }[];
  oldest_pending: { id: string; title: string; type: ContentType; waiting_days: number }[];
  contributors: { id: string; name: string }[];
}
const SERIES = [
  { key: 'APPROVED', label: 'Đã duyệt', color: '#db952d' },
  { key: 'REJECTED', label: 'Từ chối', color: '#af3526' },
  { key: 'PENDING', label: 'Chờ duyệt', color: '#e6c797' },
];
const TYPES: ContentType[] = ['QUESTION', 'EXAM', 'SAMPLE_ANSWER', 'POST', 'COURSE'];
const v = (n: number) => n.toLocaleString('vi-VN');

/** SCR26 · Thống kê nội dung đóng góp (257:353). */
export default function ContributionReport() {
  const { me } = useAuth();
  const [range, setRange] = useState<RangeValue>({ range: '30d' });
  const [type, setType] = useState('');
  const [who, setWho] = useState('');
  const [d, setD] = useState<Contrib | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [exporting, setExporting] = useState(false);
  const query = `${rangeQuery(range)}${type ? `&type=${type}` : ''}${who ? `&contributor_id=${who}` : ''}`;

  useEffect(() => {
    let off = false;
    setState('loading');
    api<Contrib>(`/admin/reports/contributions?${query}`).then((x) => !off && (setD(x), setState('ok'))).catch(() => !off && setState('error'));
    return () => {
      off = true;
    };
  }, [query]);

  const exportXlsx = async () => {
    setExporting(true);
    try {
      await downloadXlsx(`/admin/reports/contributions/export?${query}`);
    } catch {
      showActionError();
    } finally {
      setExporting(false);
    }
  };
  const k = d?.kpis;

  return (
    <div className={a.body}>
      <div className={a.head}>
        <p className={a.crumb}>Báo cáo/ Thống kê nội dung đóng góp</p>
        <div className={a.titleRow}>
          <div>
            <h1 className={a.title}>Thống kê nội dung đóng góp</h1>
            <p className={a.desc}>Theo dõi số lượng, chất lượng và tiến độ duyệt nội dung do Contributor gửi lên.</p>
          </div>
          {me?.role === 'ADMIN' && <button type="button" className={a.export} onClick={() => void exportXlsx()} disabled={exporting}>{exporting ? 'Đang xuất…' : 'Xuất báo cáo'}</button>}
        </div>
        <ReportTabs />
        <div className={r.filters}>
          <RangeFilter value={range} onChange={setRange} />
          <label className={f.selCol}>
            <span>Loại nội dung</span>
            <span className={f.select}>
              <select value={type} onChange={(e) => setType(e.target.value)}>
                <option value="">Tất cả loại</option>
                {TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
              </select>
              <img src="/figma/m2/c-chev.svg" alt="" width={14} height={14} />
            </span>
          </label>
          <label className={f.selCol}>
            <span>Người đóng góp</span>
            <span className={f.select}>
              <select value={who} onChange={(e) => setWho(e.target.value)}>
                <option value="">Tất cả người đóng góp</option>
                {d?.contributors.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <img src="/figma/m2/c-chev.svg" alt="" width={14} height={14} />
            </span>
          </label>
          <ResetButton onClick={() => (setRange({ range: '30d' }), setType(''), setWho(''))} />
        </div>
      </div>
      <h2 className={r.section}>Tổng quan trong kì</h2>
      {state === 'error' && <p className={a.state}>Không tải được báo cáo. Vui lòng thử lại.</p>}
      {state !== 'error' && !d && <p className={a.state}>Đang tải…</p>}
      {d && k && (
        <>
          <KpiCards items={[
            ['Tổng đã gửi', { value: k.submitted, delta_percent: null }], ['Chờ duyệt', { value: k.pending, delta_percent: null }],
            ['Đã duyệt', { value: k.approved, delta_percent: null }], ['Từ chối', { value: k.rejected, delta_percent: null }],
            ['Tỷ lệ được duyệt', { value: k.approval_rate === null ? '—' : `${k.approval_rate}%`, delta_percent: null }],
            ['Duyệt trung bình', { value: k.avg_review_days === null ? '—' : `${k.avg_review_days.toString().replace('.', ',')} ngày`, delta_percent: null }],
          ]} />
          <div className={r.row}>
            <section className={`${r.card} ${r.chart}`}>
              <h2>Nội dung gửi theo {d.series.unit === 'day' ? 'ngày' : 'tuần'}</h2>
              <StackedBars points={d.series.points} series={SERIES} />
            </section>
            <section className={`${r.card} ${r.side} ${s.types}`}>
              <h2>Phân bố theo loại</h2>
              {d.by_type.length ? <ShareBars rows={d.by_type.map((x) => ({ label: TYPE_LABEL[x.type], count: x.count, percent: x.percent }))} /> : <p className={a.state}>Chưa có nội dung gửi trong kỳ.</p>}
            </section>
          </div>
          <div className={r.row}>
            <RankTable title="Xếp hạng người đóng góp" cols={['Người đóng góp', 'Đã gửi', 'Tỷ lệ được duyệt']} rows={d.ranking.map((x) => ({ rank: x.rank, name: x.user.name, count: x.sent, percent: x.approval_rate, last: x.last_active_at }))} />
            <section className={`${r.card} ${r.side}`}>
              <h2>Nội dung chờ duyệt lâu nhất</h2>
              <div className={s.list}>
                {d.oldest_pending.length === 0 && <p className={a.state}>Không có nội dung đang chờ duyệt.</p>}
                {d.oldest_pending.map((c) => (
                  <Link key={c.id} href={`/quan-tri/noi-dung/xem/${c.id}/`} className={s.item}>
                    <span><b>{c.title}</b><small>{TYPE_LABEL[c.type]}</small></span>
                    <i>Chờ {v(c.waiting_days)} ngày</i>
                  </Link>
                ))}
              </div>
              <Link href="/quan-tri/noi-dung/hang-cho/" className={r.more}>Xem toàn bộ hàng chờ ›</Link>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
