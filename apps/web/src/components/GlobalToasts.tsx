'use client';
import { useEffect, useState } from 'react';
import s from './Toast.module.css';

const ERROR_EVENT = 'ielts4u:action-error';

/** ST08: gọi khi một thao tác thất bại mà màn hình không có hộp lỗi riêng. */
export function showActionError() {
  window.dispatchEvent(new Event(ERROR_EVENT));
}

/** ST07 (mất kết nối mạng) và ST08 (lỗi thao tác). */
export function GlobalToasts() {
  const [offline, setOffline] = useState(false);
  const [err, setErr] = useState(false);
  useEffect(() => {
    setOffline(!navigator.onLine);
    const off = () => setOffline(true);
    const on = () => setOffline(false);
    let t: ReturnType<typeof setTimeout> | undefined;
    const fail = () => {
      setErr(true);
      clearTimeout(t);
      t = setTimeout(() => setErr(false), 4000);
    };
    window.addEventListener('offline', off);
    window.addEventListener('online', on);
    window.addEventListener(ERROR_EVENT, fail);
    return () => {
      window.removeEventListener('offline', off);
      window.removeEventListener('online', on);
      window.removeEventListener(ERROR_EVENT, fail);
      clearTimeout(t);
    };
  }, []);
  if (offline) return <div role="status" className={`${s.toast} ${s.global}`}>{'⚠  Mất kết nối mạng. Đang thử kết nối lại…'}</div>;
  if (err) return <div role="alert" className={`${s.toast} ${s.global}`}>{'⚠  Đã xảy ra lỗi. Vui lòng thử lại.'}</div>;
  return null;
}
