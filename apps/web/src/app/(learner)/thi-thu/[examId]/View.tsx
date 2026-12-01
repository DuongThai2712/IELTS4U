'use client';
import { usePathSegment } from '@/lib/route';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ExamDialog } from '@/components/exam/ExamDialog';
import { FullTestConfirm } from '@/components/exam/FullTestConfirm';
import { ModePicker, type ModeChoice } from '@/components/exam/ModePicker';
import { Stars } from '@/components/exam/Stars';
import { StateInner } from '@/components/state/StateScreen';
import { api, ApiError } from '@/lib/api';
import { SKILL_ICON, SKILL_LABEL, type ExamSummary, type Skill, type SkillInfo } from '@/lib/exams';
import s from './page.module.css';

/* eslint-disable @next/next/no-img-element */
const BORDER: Record<Skill, string> = { LISTENING: '#e0f2fe', READING: '#dcfce7', WRITING: '#fef3c7', SPEAKING: '#fce7f3' };
const BTN: Record<Skill, string> = { LISTENING: '#1fb8e6', READING: '#166534', WRITING: '#d97706', SPEAKING: '#9f1239' };
const vnDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' }) : '—');
type Detail = ExamSummary & { my_progress_percent: number; last_attempt_by_skill: Partial<Record<Skill, string>> };

/** SCR22 · tổng quan đề: chọn kỹ năng → popup chọn chế độ; Full Test → MD04. */
export default function ExamDetailPageView() {
  const examId = usePathSegment(1);
  const router = useRouter();
  const [exam, setExam] = useState<Detail | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'not-found' | 'error'>('loading');
  const [picker, setPicker] = useState<SkillInfo | null>(null);
  const [full, setFull] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  // Đã có lượt làm dở: hỏi Tiếp tục / Làm lại (chủ dự án duyệt vòng 22, khung MD05).
  const [resume, setResume] = useState<{ id: string; body: Record<string, unknown> } | null>(null);

  useEffect(() => {
    api<Detail>(`/exams/${encodeURIComponent(examId)}`)
      .then((e) => (setExam(e), setState('ok')))
      .catch((e) => setState(e instanceof ApiError && e.status === 404 ? 'not-found' : 'error'));
  }, [examId]);

  /** Bắt đầu lượt làm; nếu đã có lượt đang làm cùng đề/kỹ năng/chế độ thì hỏi Tiếp tục / Làm lại. */
  async function start(body: Record<string, unknown>) {
    setBusy(true);
    setErr('');
    try {
      const a = await api<{ attempt_id: string }>('/attempts', { method: 'POST', body: { exam_id: examId, ...body } });
      router.push(`/lam-bai/${a.attempt_id}`);
    } catch (e) {
      const id = e instanceof ApiError && e.code === 'ATTEMPT_IN_PROGRESS' ? (e.body.details as { attempt_id?: string } | undefined)?.attempt_id : undefined;
      if (id) {
        setPicker(null);
        setFull(false);
        setResume({ id, body });
      } else setErr(e instanceof ApiError ? e.message : 'Không thể bắt đầu bài thi. Vui lòng thử lại.');
      setBusy(false);
    }
  }

  async function restart() {
    if (!resume) return;
    setBusy(true);
    setErr('');
    try {
      await api(`/attempts/${resume.id}`, { method: 'DELETE' });
      const body = resume.body;
      setResume(null);
      await start(body);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Không thể làm lại. Vui lòng thử lại.');
      setBusy(false);
    }
  }

  if (state === 'loading') return <StateInner kind="loading" />;
  if (state !== 'ok' || !exam) return <StateInner kind={state === 'not-found' ? 'not-found' : 'error'} />;
  const pct = exam.my_progress_percent ?? 0;

  return (
    <div className={s.page}>
      <section className={s.head}>
        {exam.cover_url ? <img src={exam.cover_url} alt="" className={s.cover} /> : <div className={s.coverBlank} />}
        <div className={s.meta}>
          <h1 className={s.title}>{exam.title}</h1>
          <div className={s.line}>
            <span className={s.rating}>{exam.rating_avg ?? 0}</span>
            <Stars value={exam.rating_avg ?? 0} />
            <span>({exam.rating_count.toLocaleString('vi-VN')} đánh giá)</span>
          </div>
          <div className={s.line}>
            <img src="/figma/m1/ic-calendar.svg" alt="" width={20} height={20} />
            <span>Đăng ngày: <b>{vnDate(exam.published_at)}</b></span>
          </div>
          <div className={s.line}>
            <img src="/figma/m1/ic-thunder.svg" alt="" width={20} height={20} />
            <span>Số lượt làm bài thi: <b>{exam.attempt_count.toLocaleString('en-US')}</b></span>
          </div>
        </div>
      </section>

      <div className={s.skills}>
        <div className={s.row}>
          {exam.skills.map((k) => (
            <section key={k.skill} className={s.skill} style={{ borderColor: BORDER[k.skill] }} aria-label={SKILL_LABEL[k.skill]}>
              <div className={s.skillName}>
                <img src={k.skill === 'WRITING' ? '/figma/m1/ic-writing-hand-sm.svg' : SKILL_ICON[k.skill]} alt="" />
                {SKILL_LABEL[k.skill]}
              </div>
              <div className={s.actions}>
                <button type="button" className={s.do} style={{ background: BTN[k.skill] }} onClick={() => (setErr(''), setPicker(k))}>
                  <img src="/figma/m1/ic-play.svg" alt="" />
                  Làm bài
                </button>
                {/* Xem kết quả lượt đã nộp gần nhất của kỹ năng này (chủ dự án duyệt vòng 22). */}
                <button type="button" className={s.key} disabled={!exam.last_attempt_by_skill?.[k.skill]} onClick={() => router.push(`/lich-su/ket-qua/${exam.last_attempt_by_skill[k.skill]}/${k.skill.toLowerCase()}`)} aria-label={`Xem kết quả ${SKILL_LABEL[k.skill]} gần nhất`} title={exam.last_attempt_by_skill?.[k.skill] ? 'Xem kết quả gần nhất' : 'Chưa có bài đã nộp'}>
                  <img src={k.skill === 'WRITING' ? '/figma/m1/skill-extra-w.svg' : '/figma/m1/skill-extra.svg'} alt="" width={28} height={28} />
                </button>
              </div>
            </section>
          ))}
        </div>
        {exam.skills.length === 4 && (
          <div className={s.full}>
            <img src="/figma/m1/fulltest-bg.png" alt="" className={s.fullBg} />
            <div className={s.fullName}><img src="/figma/m1/ic-grid.svg" alt="" width={20} height={20} />Full Test</div>
            <div className={s.bar} role="progressbar" aria-label="Tiến độ Full Test" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
              <i style={{ width: `${pct}%` }} />
              <span>{pct}%</span>
            </div>
            <button type="button" className={s.start} onClick={() => (setErr(''), setFull(true))}>
              <img src="/figma/m1/ic-play.svg" alt="" />
              Bắt đầu
            </button>
          </div>
        )}
      </div>

      <ModePicker skill={picker} onClose={() => setPicker(null)} busy={busy} error={err} onStart={(c: ModeChoice) => start({ skill: picker!.skill, ...c })} />
      <ExamDialog
        open={!!resume}
        onClose={() => setResume(null)}
        icon="alert"
        title="Bạn đang có bài làm dở"
        lines={['Bạn muốn tiếp tục bài đang làm hay làm lại từ đầu?']}
        small="Làm lại sẽ hủy bài đang làm dở."
        busy={busy}
        error={err}
        buttons={[
          { label: 'Làm lại', kind: 'outline', onClick: restart },
          { label: 'Tiếp tục làm bài', kind: 'primary', onClick: () => router.push(`/lam-bai/${resume!.id}`) },
        ]}
      />
      <FullTestConfirm open={full} onClose={() => setFull(false)} busy={busy} error={err} onConfirm={() => start({ mode: 'FULL_TEST' })} />
    </div>
  );
}
