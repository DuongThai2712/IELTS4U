'use client';
import { usePathname } from 'next/navigation';

/**
 * Đọc tham số động từ URL thật (vd. /thi-thu/{id}). Bản web được xuất tĩnh: mỗi trang động chỉ có
 * một bản HTML dựng sẵn với tham số giữ chỗ "_", máy chủ Laravel trả bản đó cho mọi id,
 * nên không đọc useParams() (luôn là "_") mà đọc đoạn thứ `index` của đường dẫn.
 */
export function usePathSegment(index: number): string {
  const p = usePathname() ?? '';
  return decodeURIComponent(p.split('/').filter(Boolean)[index] ?? '');
}
