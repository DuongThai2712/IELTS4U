'use client';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useAuth, type Role } from '@/lib/auth';
import { StateInner } from '@/components/state/StateScreen';

const RANK: Record<Role, number> = { USER: 0, CONTRIBUTOR: 1, MODERATOR: 2, ADMIN: 3 };

/** Khách chỉ thấy SCR01 và các màn xác thực (E1). Mọi màn khác cần đăng nhập. Server vẫn kiểm tra quyền ở mọi API. */
export function RequireAuth({ children, minRole }: { children: React.ReactNode; minRole?: Role }) {
  const { me, ready } = useAuth();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    if (ready && !me) router.replace(`/dang-nhap?next=${encodeURIComponent(path)}`);
  }, [ready, me, router, path]);
  if (!ready || !me) return null;
  if (minRole && RANK[me.role] < RANK[minRole]) return <StateInner kind="forbidden" />; // ST03
  return <>{children}</>;
}
