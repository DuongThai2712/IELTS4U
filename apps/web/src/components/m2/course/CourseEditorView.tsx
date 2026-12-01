'use client';
import { useEffect, useState } from 'react';
import { StateInner } from '@/components/state/StateScreen';
import { api, ApiError } from '@/lib/api';
import { usePathSegment } from '@/lib/route';
import { CourseEditor } from './CourseEditor';
import type { CourseDetail } from './types';

/** Tải khóa học theo id trên URL rồi mở trình soạn (dùng chung cho khu quản trị và "Đóng góp của tôi"). */
export function CourseEditorView({ segment, base, listHref }: { segment: number; base: string; listHref: string }) {
  const id = usePathSegment(segment);
  const [c, setC] = useState<CourseDetail | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'not-found' | 'error'>('loading');
  useEffect(() => {
    if (!id || id === '_') return;
    api<CourseDetail>(`/mod/courses/${encodeURIComponent(id)}`)
      .then((d) => { setC(d); setState('ok'); })
      .catch((e) => setState(e instanceof ApiError && e.status === 404 ? 'not-found' : 'error'));
  }, [id]);
  if (state === 'ok' && c) return <CourseEditor key={c.id} initial={c} base={base} listHref={listHref} />;
  return <StateInner kind={state === 'ok' ? 'loading' : state} />;
}
