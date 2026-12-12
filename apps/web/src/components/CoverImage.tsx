'use client';
import s from './CoverImage.module.css';

/**
 * Ảnh bìa an toàn với mọi tỉ lệ ảnh.
 *
 * - Lớp dưới: cùng ảnh phóng to (cover) + làm mờ, dùng lấp kín khung.
 * - Lớp trên: ảnh gốc hiển thị trọn vẹn (contain) — không cắt, không méo.
 *
 * Nhờ vậy ảnh dọc, ảnh vuông hay ảnh ngang đều không bị mất nội dung, mà khung vẫn
 * giữ đúng kích thước cố định nên các thẻ luôn thẳng hàng.
 */
export function CoverImage({ src, alt = '' }: { src: string | null | undefined; alt?: string }) {
  if (!src) return <div className={s.blank} aria-hidden />;
  return (
    <div className={s.box}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" aria-hidden className={s.bg} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} className={s.img} />
    </div>
  );
}
