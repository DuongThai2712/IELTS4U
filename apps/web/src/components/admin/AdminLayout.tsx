'use client';
import { useEffect, useState } from 'react';
import { RequireAuth } from '@/components/RequireAuth';
import { LogoutModal } from '@/components/learner/LogoutModal';
import { AdminHeader } from './AdminHeader';
import s from './AdminLayout.module.css';

/** Khung Figma của khu quản trị rộng 1530px (SCR12). Màn hẹp hơn được thu nhỏ theo chiều ngang (quyết định D3). */
const FRAME = 1530;

/** Khung khu quản trị (Moderator trở lên): nền #f7f0dd, header B. Server vẫn kiểm tra quyền ở mọi API. */
export function AdminLayout({ children }: { children: React.ReactNode }) {
  const [logout, setLogout] = useState(false);
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const fit = () => setZoom(Math.min(1, document.documentElement.clientWidth / FRAME));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  return (
    <RequireAuth minRole="MODERATOR">
      <div className={s.page}>
        <div className={s.frame} style={{ zoom }}>
          <AdminHeader onOpenLogout={() => setLogout(true)} />
          <main className={s.main}>{children}</main>
        </div>
        <LogoutModal open={logout} onClose={() => setLogout(false)} />
      </div>
    </RequireAuth>
  );
}
