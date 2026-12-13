'use client';
import { useEffect, useState } from 'react';
import { RequireAuth } from '@/components/RequireAuth';
import s from './layout.module.css';

/** Khung Figma của phòng thi rộng 1440px (SCR22 Lis/Read/Wri/Speak). */
const FRAME = 1440;

/**
 * Phòng thi: không có header người học, chỉ logo + đồng hồ + Submit (SCR22 Lis/Read/Wri/Speak).
 * Theo quy tắc D3 (như khu quản trị): màn hẹp hơn 1440px thì thu nhỏ cả khung cho vừa chiều ngang
 * (không còn cuộn ngang, nút Submit không bị cắt); màn rộng hơn thì giữ 1440px và căn giữa.
 */
export default function Layout({ children }: { children: React.ReactNode }) {
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const fit = () => setZoom(Math.min(1, document.documentElement.clientWidth / FRAME));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  return (
    <RequireAuth>
      <div className={s.page}>
        <div className={s.frame} style={{ zoom }}>{children}</div>
      </div>
    </RequireAuth>
  );
}
