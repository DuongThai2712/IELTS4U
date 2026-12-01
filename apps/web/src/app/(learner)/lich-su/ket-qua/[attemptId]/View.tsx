'use client';
import { usePathSegment } from '@/lib/route';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { StateInner } from '@/components/state/StateScreen';
import { api, ApiError } from '@/lib/api';
import { fmtBand, hms, SKILL_COLOR, type AttemptResult, type SkillResult } from '@/lib/attempt';
import { SKILL_LABEL, splitTitle } from '@/lib/exams';
import s from './page.module.css';

/* eslint-disable @next/next/no-img-element */
const K = { LISTENING: 'L', READING: 'R', WRITING: 'W', SPEAKING: 'S' } as const;
const vn = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' }) : '—');
interface Hist { attempt_id: string; exam_title: string; submitted_at: string; band_overall: number | null }

function note(r: SkillResult) {
  if (r.skill === 'LISTENING' || r.skill === 'READING') return r.total ? `${r.correct}/${r.total} câu đúng` : '';
  if (r.skill === 'WRITING') return (r.tasks ?? []).map((t) => `Task ${t.order}: ${fmtBand(t.band)}`).join('  |  ');
  const parts = (r.parts ?? []).map((p) => `Part ${p.order}: ${fmtBand(p.band ?? null)}`);
  return parts.length > 2 ? `${parts.slice(0, 2).join('  |  ')}  \n${parts.slice(2).join('  |  ')}` : parts.join('  |  ');
}

/** SCR34 · Kết quả bài thi. Bài chỉ 1 kỹ năng thì chỉ hiện thẻ kỹ năng đó. */
export default function ResultPageView() {
  const attemptId = usePathSegment(2);
  const [r, setR] = useState<AttemptResult | null>(null);
  const [hist, setHist] = useState<Hist[]>([]);
  const [state, setState] = useState<'loading' | 'ok' | 'not-found' | 'error'>('loading');
  const router = useRouter();

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      try {
        const x = await api<AttemptResult>(`/attempts/${encodeURIComponent(attemptId)}/result`);
        if (!alive) return;
        setR(x);
        setState('ok');
        // Writing / Speaking đang được AI chấm: tự tải lại mỗi 5 giây.
        if (x.status === 'GRADING') timer = setTimeout(load, 5000);
      } catch (e) {
        if (alive) setState(e instanceof ApiError && e.status === 404 ? 'not-found' : 'error');
      }
    };
    void load();
    api<{ data: Hist[] }>('/attempts?limit=2').then((h) => alive && setHist(h.data)).catch(() => undefined);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [attemptId]);

  if (state === 'loading') return <StateInner kind="loading" />;
  if (state !== 'ok' || !r) return <StateInner kind={state === 'not-found' ? 'not-found' : 'error'} />;
  const [book, test] = splitTitle(r.exam.title);

  return (
    <div className={s.page}>
      <h1 className={s.title}>KẾT QUẢ BÀI THI</h1>
      {/* Báo cáo PDF: dùng hộp in của trình duyệt (chọn "Lưu dưới dạng PDF"). */}
      <button type="button" className={s.pdf} onClick={() => window.print()}>
        <img src="/figma/m1/res-download.svg" alt="" width={25} height={20} />
        Xem báo cáo chi tiết (PDF)
      </button>
      <button type="button" className={s.rate} onClick={() => router.push(`/thi-thu/${r.exam.id}/danh-gia?tu=${r.attempt_id}`)}>★ Đánh giá đề thi</button>
      <p className={s.sub}>Bạn đã hoàn thành bài thi. Dưới đây là kết quả chi tiết của bạn</p>

      <section className={s.hero}>
        {r.exam.cover_url ? <img src={r.exam.cover_url} alt="" className={s.cover} /> : <div className={s.coverBlank} />}
        <div className={s.heroInfo}>
          <h2>{r.exam.title}</h2>
          <div className={s.overall}>
            <span className={s.circle}>
              <img src="/figma/m1/res-band-circle.svg" alt="" />
              <span>{r.status === 'GRADING' ? '…' : fmtBand(r.band_overall)}</span>
            </span>
            <p>Overall Band Score</p>
          </div>
        </div>
      </section>

      <aside className={s.side}>
        <section className={s.panel} aria-label="Tổng quan">
          <div className={s.panelHead}><span><img src="/figma/m1/res-zoom.svg" alt="" width={20} height={20} />Tổng quan</span></div>
          <div className={s.kv}><span><img src="/figma/m1/res-book.svg" alt="" width={18} height={18} />Bộ đề</span>{book}</div>
          <div className={s.kv}><span><img src="/figma/m1/res-doc.svg" alt="" width={18} height={18} />Test</span>{test || '—'}</div>
          <div className={s.kv}><span><img src="/figma/m1/res-cal.svg" alt="" width={18} height={18} />Ngày làm</span>{vn(r.started_at)}</div>
          <div className={s.kv}><span><img src="/figma/m1/res-time.svg" alt="" width={18} height={18} />Thời gian làm</span>{hms(r.duration_seconds)}</div>
        </section>
        <section className={s.panel} aria-label="Lịch sử bài thi">
          <div className={s.panelHead}>
            <span><img src="/figma/m1/res-history.svg" alt="" width={20} height={20} />Lịch sử bài thi</span>
            <Link href="/lich-su" className={s.all}><u>Xem tất cả</u>  →</Link>
          </div>
          {hist.map((h) => (
            <Link key={h.attempt_id} href={`/lich-su/ket-qua/${h.attempt_id}`} className={`${s.hist} ${h.attempt_id === r.attempt_id ? s.histOn : ''}`}>
              <img src={`/figma/m1/${h.attempt_id === r.attempt_id ? 'res-dot-on' : 'res-dot-off'}.svg`} alt="" width={15} height={15} />
              <div>
                <b>{h.exam_title}</b>
                <span>{vn(h.submitted_at)}  -  Band {fmtBand(h.band_overall)}</span>
              </div>
            </Link>
          ))}
        </section>
      </aside>

      <h2 className={s.skillsTitle}><img src="/figma/m1/res-chart.svg" alt="" width={40} height={40} />Kết quả theo kỹ năng</h2>
      <div className={s.cards}>
        {r.skills.map((k) => (
          <section key={k.skill} className={s.card} aria-label={SKILL_LABEL[k.skill]}>
            <div className={s.cardHead} style={{ color: k.skill === 'LISTENING' ? '#1fb8e6' : SKILL_COLOR[k.skill] }}>
              <span className={s.ring}><img src={`/figma/m1/res-ring-${K[k.skill]}.svg`} alt="" /><img src={`/figma/m1/res-ic-${K[k.skill]}.svg`} alt="" /></span>
              {SKILL_LABEL[k.skill]}
            </div>
            <div className={s.score}><b>{k.graded ? fmtBand(k.band) : '—'}</b><span>/9.0</span></div>
            {k.graded ? <p className={s.note}>{note(k)}</p> : <p className={s.pending}>{r.status === 'AI_FAILED' ? 'Lỗi chấm AI — đang chờ chấm lại' : 'Đang chấm bằng AI…'}</p>}
            <Link href={`/lich-su/ket-qua/${r.attempt_id}/${k.skill.toLowerCase()}`} className={s.more}>Xem chi tiết →</Link>
          </section>
        ))}
      </div>
    </div>
  );
}
