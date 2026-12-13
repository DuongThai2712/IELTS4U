'use client';
import { useLayoutEffect, useState } from 'react';
import { RequireAuth } from '@/components/RequireAuth';
import s from './layout.module.css';

/** Khung Figma của phòng thi rộng 1440px (SCR22 Lis/Read/Wri/Speak). */
const FRAME = 1440;
/** Mức thu nhỏ tối thiểu để chữ (16px → ~11px) và nút còn đọc/bấm được; hẹp hơn nữa thì cuộn ngang. */
const MIN_ZOOM = 0.7;

/**
 * Phòng thi: không có header người học, chỉ logo + đồng hồ + Submit (SCR22 Lis/Read/Wri/Speak).
 * Theo quy tắc D3 (như khu quản trị): màn hẹp hơn 1440px thì thu nhỏ cả khung cho vừa chiều ngang
 * (không còn cuộn ngang, nút Submit không bị cắt); màn rộng hơn thì giữ 1440px và căn giữa.
 * Không thu nhỏ dưới MIN_ZOOM (điện thoại): khi đó trang cho cuộn ngang thay vì làm chữ quá nhỏ.
 * Biến --room-h = chiều cao cửa sổ theo đơn vị khung: Listening/Reading/Writing co khung làm bài theo nó
 * để vừa một màn hình như giao diện thi thật (chủ dự án đồng ý 13/12/2026).
 */
export default function Layout({ children }: { children: React.ReactNode }) {
  const [zoom, setZoom] = useState(1);
  // Chiều cao cửa sổ tính theo đơn vị của khung (sau khi thu nhỏ) — các phần làm bài dùng để vừa một màn hình.
  const [h, setH] = useState(900);
  // useLayoutEffect: tính mức thu nhỏ trước khi trình duyệt vẽ, để khung không hiện ở 1440px rồi mới co lại.
  useLayoutEffect(() => {
    const fit = () => {
      const z = Math.max(MIN_ZOOM, Math.min(1, document.documentElement.clientWidth / FRAME));
      setZoom(z);
      setH(window.innerHeight / z);
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  return (
    <RequireAuth>
      <div className={s.page}>
        <div className={s.frame} style={{ zoom, ['--room-h' as string]: `${h}px` }}>{children}</div>
      </div>
    </RequireAuth>
  );
}
