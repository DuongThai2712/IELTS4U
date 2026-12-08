'use client';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

/**
 * Beacon "lượt truy cập" (Module 5, định nghĩa vòng 12): gửi PAGE_VIEW kèm mã ngẫu nhiên của trình duyệt.
 * Không gửi thông tin cá nhân; khu quản trị không tính. Gom sự kiện 2 giây/lần, gửi nốt khi đóng trang.
 */
let queue: { type: 'PAGE_VIEW'; path: string }[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

function clientId(): string {
  try {
    let id = localStorage.getItem('ielts4u_cid');
    if (!id || !/^[a-f0-9]{32}$/.test(id)) {
      id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
      localStorage.setItem('ielts4u_cid', id);
    }
    return id;
  } catch {
    return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  }
}

function flush() {
  if (timer) clearTimeout(timer);
  timer = null;
  if (!queue.length) return;
  const body = JSON.stringify({ client_id: clientId(), events: queue.slice(0, 20) });
  queue = [];
  const blob = new Blob([body], { type: 'application/json' });
  if (!navigator.sendBeacon?.('/api/v1/analytics/events', blob)) {
    void fetch('/api/v1/analytics/events', { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true }).catch(() => {});
  }
}

export function PageViewBeacon() {
  const path = usePathname();
  useEffect(() => {
    if (!path || path.startsWith('/quan-tri')) return;
    queue.push({ type: 'PAGE_VIEW', path: path.slice(0, 200) });
    if (!timer) timer = setTimeout(flush, 2000);
  }, [path]);
  useEffect(() => {
    const h = () => document.visibilityState === 'hidden' && flush();
    document.addEventListener('visibilitychange', h);
    return () => document.removeEventListener('visibilitychange', h);
  }, []);
  return null;
}
