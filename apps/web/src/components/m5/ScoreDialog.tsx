'use client';
import { useEffect, useState } from 'react';
import s from '@/components/admin/AdminForm.module.css';
import { Modal } from '@/components/Modal';
import { api, ApiError } from '@/lib/api';
import type { Skill } from '@/lib/m5';
import x from './ScoreDialog.module.css';

const BANDS = Array.from({ length: 19 }, (_, i) => (i * 0.5).toFixed(1));
const CRITERIA: Record<'WRITING' | 'SPEAKING', [string, string][]> = {
  WRITING: [['task', 'Task Response / Achievement'], ['coherence', 'Coherence & Cohesion'], ['lexical', 'Lexical Resource'], ['grammar', 'Grammatical Range & Accuracy']],
  SPEAKING: [['fluency', 'Fluency & Coherence'], ['lexical', 'Lexical Resource'], ['grammar', 'Grammatical Range & Accuracy'], ['pronunciation', 'Pronunciation']],
};

/**
 * Sửa điểm thủ công (C03, chủ dự án duyệt vòng 24): chỉ phần Viết/Nói, bắt buộc lý do, ghi nhật ký "Sửa điểm".
 * Figma chưa có thiết kế → dựng theo khung hộp thoại biểu mẫu quản trị (MD2) như Khóa tài khoản / Chặn IP.
 */
export function ScoreDialog({ attempt, onClose, onDone }: { attempt: { id: string; code: string; user: { name: string } | null; ai_skills: Skill[] } | null; onClose: () => void; onDone: (msg: string) => void }) {
  const skills = (attempt?.ai_skills ?? []).filter((k): k is 'WRITING' | 'SPEAKING' => k === 'WRITING' || k === 'SPEAKING');
  const [skill, setSkill] = useState<'WRITING' | 'SPEAKING'>('WRITING');
  const [band, setBand] = useState('');
  const [crit, setCrit] = useState<Record<string, string>>({});
  const [comment, setComment] = useState('');
  const [reason, setReason] = useState('');
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!attempt) return;
    setSkill(skills[0] ?? 'WRITING');
    setBand('');
    setCrit({});
    setComment('');
    setReason('');
    setErr({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt?.id]);

  const close = () => !busy && onClose();
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!attempt) return;
    const er: Record<string, string> = {};
    if (!band) er.band = 'Vui lòng chọn band';
    if (reason.trim().length < 5) er.reason = 'Lý do tối thiểu 5 ký tự';
    setErr(er);
    if (Object.keys(er).length) return;
    const criteria = Object.fromEntries(Object.entries(crit).filter(([, v]) => v !== '').map(([k, v]) => [k, Number(v)]));
    setBusy(true);
    try {
      await api(`/admin/attempts/${attempt.id}/scores`, { method: 'PATCH', body: { skill, band: Number(band), criteria: Object.keys(criteria).length ? criteria : undefined, comment: comment.trim() || undefined, reason: reason.trim() } });
      setBusy(false);
      onDone(`Đã cập nhật điểm ${skill === 'WRITING' ? 'Viết' : 'Nói'} của ${attempt.code}`);
    } catch (y) {
      setBusy(false);
      if (y instanceof ApiError) {
        const f = y.body.details?.fields ?? {};
        setErr(Object.keys(f).length ? (f as Record<string, string>) : { form: y.message });
      } else setErr({ form: 'Không thể lưu. Vui lòng thử lại.' });
    }
  }

  return (
    <Modal open={!!attempt} onClose={close} label="Sửa điểm thủ công" busy={busy}>
      <form className={s.box} onSubmit={submit} noValidate>
        <h2 className={s.title}>SỬA ĐIỂM THỦ CÔNG</h2>
        <div className={s.card}>
          <div>
            <div className={s.who}>{attempt?.code}</div>
            <div className={s.whoSub}>{attempt?.user?.name ?? ''}</div>
          </div>
          <div className={x.grid}>
            <div className={s.field}>
              <label htmlFor="sc-skill">Phần thi</label>
              <select id="sc-skill" value={skill} onChange={(e) => (setSkill(e.target.value as 'WRITING' | 'SPEAKING'), setCrit({}))}>
                {skills.map((k) => <option key={k} value={k}>{k === 'WRITING' ? 'Viết (Writing)' : 'Nói (Speaking)'}</option>)}
              </select>
            </div>
            <div className={s.field}>
              <label htmlFor="sc-band">Band mới</label>
              <select id="sc-band" value={band} onChange={(e) => setBand(e.target.value)} aria-invalid={!!err.band}>
                <option value="">Chọn band</option>
                {BANDS.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
              {err.band && <p className={s.err} role="alert">{err.band}</p>}
            </div>
          </div>
          <div className={x.grid}>
            {CRITERIA[skill].map(([k, t]) => (
              <div key={k} className={s.field}>
                <label htmlFor={`sc-${k}`}>{t} <span className={x.opt}>(không bắt buộc)</span></label>
                <select id={`sc-${k}`} value={crit[k] ?? ''} onChange={(e) => setCrit((c) => ({ ...c, [k]: e.target.value }))}>
                  <option value="">Giữ nguyên</option>
                  {BANDS.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </div>
            ))}
          </div>
          <div className={s.field}>
            <label htmlFor="sc-comment">Nhận xét cho người học <span className={x.opt}>(không bắt buộc)</span></label>
            <textarea id="sc-comment" className={x.area} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} rows={3} />
          </div>
          <div className={s.field}>
            <label htmlFor="sc-reason">Lý do sửa điểm</label>
            <input id="sc-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} aria-invalid={!!err.reason} placeholder="VD: Giám khảo chấm lại theo yêu cầu phúc khảo" />
            {err.reason && <p className={s.err} role="alert">{err.reason}</p>}
          </div>
          {err.form && <p className={s.err} role="alert">{err.form}</p>}
        </div>
        <div className={s.actions}>
          <button type="button" className={s.cancel} onClick={close} disabled={busy}>Hủy</button>
          <button type="submit" className={s.ok} disabled={busy} aria-busy={busy || undefined}>Lưu điểm</button>
        </div>
      </form>
    </Modal>
  );
}
