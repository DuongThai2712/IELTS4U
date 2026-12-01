'use client';
import { useEffect, useState } from 'react';
import { ContributionForm } from '@/components/m2/ContributionForm';
import { StateInner } from '@/components/state/StateScreen';
import { api, ApiError } from '@/lib/api';
import type { ContentDetail } from '@/lib/content';
import { usePathSegment } from '@/lib/route';

/** SCR30 · Chỉnh sửa tài liệu (394:957). */
export default function View() {
  const id = usePathSegment(2);
  const [doc, setDoc] = useState<ContentDetail | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'notfound' | 'error'>('loading');
  useEffect(() => {
    if (!id || id === '_') return;
    api<ContentDetail>(`/contributions/${encodeURIComponent(id)}`)
      .then((d) => { setDoc(d); setState('ok'); })
      .catch((e) => setState(e instanceof ApiError && e.status === 404 ? 'notfound' : 'error'));
  }, [id]);
  if (state === 'ok' && doc) return <ContributionForm key={doc.id} initial={doc} />;
  return <StateInner kind={state === 'notfound' ? 'not-found' : state === 'error' ? 'error' : 'loading'} />;
}
