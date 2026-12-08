'use client';
import { usePathSegment } from '@/lib/route';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ExamDialog } from '@/components/exam/ExamDialog';
import { LRSection } from '@/components/exam/room/LRSection';
import { RoomHeader, useRemaining } from '@/components/exam/room/RoomHeader';
import { SpeakingSection } from '@/components/exam/room/SpeakingSection';
import { useAttempt } from '@/components/exam/room/useAttempt';
import { WritingSection } from '@/components/exam/room/WritingSection';
import { StateScreen } from '@/components/state/StateScreen';
import { api, ApiError } from '@/lib/api';
import type { AttemptView } from '@/lib/attempt';

/** Phòng làm bài: Listening / Reading / Writing / Speaking; MD05 → MD06. Full Test: nộp = sang kỹ năng tiếp theo. */
export default function ExamRoomPageView() {
  const attemptId = usePathSegment(1);
  const router = useRouter();
  const st = useAttempt(attemptId);
  const { view } = st;
  const [confirm, setConfirm] = useState(false);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const remaining = useRemaining(view?.deadline_at ?? null, view?.server_time ?? new Date().toISOString());
  const autoSent = useRef(false);

  // Đã nộp từ trước (mở lại link) → vào thẳng kết quả.
  useEffect(() => {
    if (view && view.status !== 'IN_PROGRESS') router.replace(`/lich-su/ket-qua/${view.attempt_id}`);
  }, [view, router]);

  async function submit() {
    setBusy(true);
    setErr('');
    await st.flush();
    try {
      const r = await api<AttemptView | { status: string }>(`/attempts/${attemptId}/submit`, { method: 'POST', headers: { 'Idempotency-Key': `${attemptId}-${view?.current_skill}` } });
      setConfirm(false);
      if ('section' in r) {
        st.apply(r);
        window.scrollTo(0, 0);
      } else setDone(true);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Không thể nộp bài. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }

  // Hết giờ: lưu lần cuối; server tự nộp (TIMER). Tải lại để chuyển kỹ năng / vào kết quả.
  useEffect(() => {
    if (remaining === 0 && view && !autoSent.current) {
      autoSent.current = true;
      void st.flush().then(() => setTimeout(() => void st.reload().then(() => (autoSent.current = false)), 6000));
    }
  }, [remaining, view, st]);

  if (st.error) return <StateScreen kind={st.error} />;
  if (!view) return <StateScreen kind="loading" />;
  const skill = view.section.skill;

  return (
    <>
      <RoomHeader skill={skill} remaining={remaining} onSubmit={() => (setErr(''), setConfirm(true))} busy={busy} saveState={st.saveState} hideSubmit={skill === 'SPEAKING'} mmss={skill === 'SPEAKING'} />
      {(skill === 'LISTENING' || skill === 'READING') && <LRSection key={skill} view={view} answers={st.answers} setAnswer={st.setAnswer} flush={() => void st.flush()} />}
      {skill === 'WRITING' && <WritingSection key={skill} view={view} texts={st.writing} setText={st.setText} flush={() => void st.flush()} />}
      {skill === 'SPEAKING' && <SpeakingSection key={skill} view={view} onFinish={() => (setErr(''), setConfirm(true))} />}
      <ExamDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        icon="alert"
        title="Xác nhận nộp bài"
        lines={['Bạn có chắc chắn muốn nộp bài?']}
        small="Sau khi nộp, bạn sẽ không thể chỉnh sửa bài làm"
        busy={busy}
        error={err}
        buttons={[
          { label: 'Tiếp tục làm bài', kind: 'outline', onClick: () => setConfirm(false) },
          { label: 'Xác nhận nộp bài', kind: 'primary', onClick: submit },
        ]}
      />
      <ExamDialog
        open={done}
        onClose={() => router.push('/thi-thu')}
        icon="check"
        layout="col"
        title="Nộp bài thành công"
        lines={['Bài làm của bạn đã được ghi nhận']}
        buttons={[
          { label: 'Xem kết quả', kind: 'primary', onClick: () => router.push(`/lich-su/ket-qua/${attemptId}`) },
          { label: 'Quay về danh sách đề thi', kind: 'outline', onClick: () => router.push('/thi-thu') },
        ]}
      />
    </>
  );
}
