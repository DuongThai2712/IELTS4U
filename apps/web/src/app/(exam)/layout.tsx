import { RequireAuth } from '@/components/RequireAuth';
import s from './layout.module.css';

/** Phòng thi: không có header người học, chỉ logo + đồng hồ + Submit (SCR22 Lis/Read/Wri/Speak). */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth>
      <div className={s.page}>{children}</div>
    </RequireAuth>
  );
}
