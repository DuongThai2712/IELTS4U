'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useRef, useState } from 'react';
import { SandDialog } from '@/components/SandDialog';
import s from './AccountShell.module.css';

const TABS = [
  ['/tai-khoan/ho-so', 'Hồ sơ', 187],
  ['/tai-khoan/muc-tieu', 'Mục tiêu học tập', 269],
  ['/tai-khoan/bao-mat', 'Bảo mật & thiết bị', 285],
  ['/tai-khoan/tien-do', 'Dashboard tiến độ', 285],
] as const;

interface DirtyGuard {
  /** Trang con báo có thay đổi chưa lưu và cách lưu. */
  setDirty: (save: (() => Promise<boolean>) | null) => void;
}
const Ctx = createContext<DirtyGuard>({ setDirty: () => {} });
export const useDirtyGuard = () => useContext(Ctx);

export function Notice({ kind, children }: { kind: 'ok' | 'warning'; children: React.ReactNode }) {
  return (
    <div className={`${s.notice} ${kind === 'ok' ? s.ok : ''}`} role={kind === 'ok' ? 'status' : 'alert'}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={kind === 'ok' ? '/figma/icon-tick-circle.svg' : '/figma/icon-warning.svg'} alt="" width={kind === 'ok' ? 24 : 25} height={kind === 'ok' ? 24 : 25} />
      {children}
    </div>
  );
}

/** Tiêu đề + 4 tab. Chuyển tab khi còn thay đổi chưa lưu → MD05. */
export function AccountShell({ children, notice }: { children: React.ReactNode; notice?: React.ReactNode }) {
  // Bản xuất tĩnh có dấu "/" cuối (trailingSlash) — chuẩn hóa để tab đang mở được tô viền.
  const path = (usePathname() ?? '').replace(/\/+$/, '');
  const router = useRouter();
  const save = useRef<(() => Promise<boolean>) | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const go = (href: string) => (e: React.MouseEvent) => {
    if (!save.current || href === path) return;
    e.preventDefault();
    setPending(href);
  };

  return (
    <Ctx.Provider value={{ setDirty: (fn) => (save.current = fn) }}>
      <div className={s.wrap}>
        <h1 className={s.title}>CÀI ĐẶT TÀI KHOẢN</h1>
        {notice}
        <nav className={s.tabs} aria-label="Cài đặt tài khoản">
          {TABS.map(([href, label, w]) => (
            <Link key={href} href={href} onClick={go(href)} className={`${s.tab} ${path === href ? s.active : ''}`} style={{ width: w }} aria-current={path === href ? 'page' : undefined}>
              {label}
            </Link>
          ))}
        </nav>
        {children}
      </div>
      <SandDialog
        open={pending !== null}
        onClose={() => setPending(null)}
        busy={saving}
        title="BẠN CÓ  THAY ĐỔI CHƯA LƯU"
        text="Nếu rời đi, các thay đổi sẽ bị mất"
        actions={[
          { label: 'Ở lại', kind: 'outline', onClick: () => setPending(null) },
          { label: 'Bỏ thay đổi', kind: 'outline', onClick: () => ((save.current = null), router.push(pending!)) },
          {
            label: 'Lưu và rời đi',
            kind: 'primary',
            loading: saving,
            onClick: async () => {
              setSaving(true);
              const ok = await save.current!();
              setSaving(false);
              if (ok) {
                save.current = null;
                router.push(pending!);
              } else setPending(null);
            },
          },
        ]}
      />
    </Ctx.Provider>
  );
}
