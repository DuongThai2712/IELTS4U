'use client';
import { useEffect, useState } from 'react';
import { ExamComposer } from '@/components/m2/ExamComposer';
import { StateInner } from '@/components/state/StateScreen';
import { api, ApiError } from '@/lib/api';
import type { ContentDetail } from '@/lib/content';
import { usePathSegment } from '@/lib/route';

/** SCR38 · Soạn đề có cấu trúc cho một tài liệu (đề của Contributor trong hàng chờ, hoặc đề tự soạn). */
export default function View() {
  const id = usePathSegment(3);
  const [doc, setDoc] = useState<ContentDetail | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'not-found' | 'error'>('loading');
  useEffect(() => {
    if (!id || id === '_') return;
    api<ContentDetail>(`/mod/contents/${encodeURIComponent(id)}`)
      .then((d) => { setDoc(d); setState('ok'); })
      .catch((e) => setState(e instanceof ApiError && e.status === 404 ? 'not-found' : 'error'));
  }, [id]);
  if (state === 'ok' && doc) return <ExamComposer key={doc.id} initial={doc} />;
  return <StateInner kind={state === 'ok' ? 'loading' : state} />;
}
