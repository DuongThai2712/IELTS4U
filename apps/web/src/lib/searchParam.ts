'use client';
import { useEffect } from 'react';

const EVENT = 'ielts4u:search-q';

/**
 * Nhận từ khóa từ "Xem thêm ›" của DD11 (đường dẫn ?q=...). Đọc khi mở trang; nếu đang ở đúng trang đó thì
 * Link của Next không tải lại trang, nên DD11 phát thêm sự kiện để trang cập nhật ô tìm kiếm.
 */
export function useSearchQueryParam(apply: (q: string) => void) {
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('q');
    if (q) apply(q);
    const h = (e: Event) => apply((e as CustomEvent<string>).detail);
    window.addEventListener(EVENT, h);
    return () => window.removeEventListener(EVENT, h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

export function announceSearchQuery(q: string) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: q }));
}
