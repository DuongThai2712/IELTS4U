'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import type { AttemptView } from '@/lib/attempt';

type Value = string | string[];

/** Tải lượt làm, giữ câu trả lời, tự lưu 10 giây/lần và khi rời ô (docs/02 mục 4.4). */
export function useAttempt(id: string) {
  const [view, setView] = useState<AttemptView | null>(null);
  const [error, setError] = useState<'not-found' | 'error' | null>(null);
  const [answers, setAnswers] = useState<Record<string, Value>>({});
  const [writing, setWriting] = useState<Record<string, string>>({});
  const [saveState, setSaveState] = useState<'saving' | 'saved' | 'error' | null>(null);
  const dirtyA = useRef<Set<string>>(new Set());
  const dirtyW = useRef<Set<string>>(new Set());
  const seq = useRef(0);
  const ref = useRef({ answers, writing });
  ref.current = { answers, writing };

  const apply = useCallback((v: AttemptView) => {
    setView(v);
    seq.current = Math.max(seq.current, v.client_seq);
    setAnswers(Object.fromEntries(v.answers.map((a) => [a.question_id, a.value])));
    setWriting(Object.fromEntries(v.writing.map((w) => [w.task_id, w.text])));
  }, []);

  const load = useCallback(async () => {
    try {
      apply(await api<AttemptView>(`/attempts/${encodeURIComponent(id)}`));
    } catch (e) {
      setError(e instanceof ApiError && e.status === 404 ? 'not-found' : 'error');
    }
  }, [id, apply]);
  useEffect(() => void load(), [load]);

  const flush = useCallback(async () => {
    if (!dirtyA.current.size && !dirtyW.current.size) return true;
    const a = [...dirtyA.current];
    const w = [...dirtyW.current];
    dirtyA.current.clear();
    dirtyW.current.clear();
    seq.current += 1;
    setSaveState('saving');
    try {
      await api(`/attempts/${encodeURIComponent(id)}/answers`, {
        method: 'PATCH',
        body: {
          client_seq: seq.current,
          answers: a.map((q) => ({ question_id: q, value: ref.current.answers[q] ?? null })),
          writing: w.map((t) => ({ task_id: t, text: ref.current.writing[t] ?? '' })),
        },
      });
      setSaveState('saved');
      return true;
    } catch (e) {
      a.forEach((x) => dirtyA.current.add(x));
      w.forEach((x) => dirtyW.current.add(x));
      setSaveState(e instanceof ApiError && e.code === 'ATTEMPT_CLOSED' ? null : 'error');
      return false;
    }
  }, [id]);

  useEffect(() => {
    const t = setInterval(() => void flush(), 10_000);
    const leave = () => void flush();
    window.addEventListener('pagehide', leave);
    return () => {
      clearInterval(t);
      window.removeEventListener('pagehide', leave);
    };
  }, [flush]);

  const setAnswer = (qid: string, v: Value) => {
    setAnswers((cur) => ({ ...cur, [qid]: v }));
    dirtyA.current.add(qid);
  };
  const setText = (taskId: string, text: string) => {
    setWriting((cur) => ({ ...cur, [taskId]: text }));
    dirtyW.current.add(taskId);
  };

  return { view, error, answers, writing, setAnswer, setText, flush, saveState, apply, reload: load };
}
