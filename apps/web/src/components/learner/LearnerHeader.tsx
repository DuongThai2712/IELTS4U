'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { LearnerSearch } from '@/components/search/LearnerSearch';
import { useAuth } from '@/lib/auth';
import { useRealtime } from '@/lib/realtime';
import s from './LearnerHeader.module.css';

const NAV = [
  ['/trang-chu', 'Trang chủ'],
  ['/khoa-hoc', 'Khóa học'],
  ['/dien-dan', 'Diễn đàn'],
  ['/thi-thu', 'Thi thử'],
  ['/lich-su', 'Lịch sử'],
  ['/ban-be', 'Bạn bè'],
] as const;

/** Header A (vòng 3–5) — dùng cho mọi màn người học. Mục đang mở: chữ đen + gạch chân màu brand. */
export function LearnerHeader({ onOpenLogout }: { onOpenLogout: () => void }) {
  // Số chưa đọc trên biểu tượng tin nhắn và chuông (Module 6, ý 11).
  const { badges } = useRealtime();
  const unreadMessages = badges.messages;
  const unreadNotes = badges.notifications;
  const path = usePathname();
  const { me } = useAuth();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const [searching, setSearching] = useState(false);
  const closeSearch = useCallback(() => setSearching(false), []);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !menuRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  const isStaff = me?.role === 'MODERATOR' || me?.role === 'ADMIN';
  const isContributor = me?.role !== 'USER';

  return (
    <header className={s.header}>
      <Link href="/trang-chu" className={s.logo} aria-label="IELTS4U – Trang chủ">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/figma/header-logo.svg" alt="" className={s.logoMark} />
        <span className={s.logoText}>IELTS4U</span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/figma/header-logo-line.svg" alt="" className={s.logoLine} />
        <span className={s.logoTag}>IELTS PREP, MADE SIMPLE</span>
      </Link>
      <nav className={s.nav} aria-label="Điều hướng chính">
        {NAV.map(([href, label]) => (
          <Link key={href} href={href} className={path.startsWith(href) ? s.active : undefined} aria-current={path.startsWith(href) ? 'page' : undefined}>
            {label}
          </Link>
        ))}
      </nav>
      <div className={s.searchWrap}>
        <button type="button" className={s.search} aria-label="Tìm kiếm" aria-haspopup="dialog" aria-expanded={searching} onClick={() => setSearching((x) => !x)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/figma/icon-search.svg" alt="" width={48} height={48} />
        </button>
        {searching && <LearnerSearch onClose={closeSearch} />}
      </div>
      <Link href="/tin-nhan" className={s.chat} aria-label={`Tin nhắn${unreadMessages ? ` (${unreadMessages} chưa đọc)` : ''}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/figma/icon-chat.svg" alt="" width={28} height={28} />
      </Link>
      {unreadMessages > 0 && <span className={s.badge}>{unreadMessages > 9 ? '9+' : unreadMessages}</span>}
      <Link href="/thong-bao" className={s.bell} aria-label={`Thông báo${unreadNotes ? ` (${unreadNotes} chưa đọc)` : ''}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/figma/icon-bell.svg" alt="" width={48} height={48} />
      </Link>
      {unreadNotes > 0 && <span className={`${s.badge} ${s.bellBadge}`}>{unreadNotes > 9 ? '9+' : unreadNotes}</span>}
      <div ref={menuRef}>
        <button type="button" className={s.avatar} aria-label="Menu tài khoản" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {me?.avatar_url && <img src={me.avatar_url} alt="" />}
        </button>
        {open && (
          <div className={s.menu} role="menu" onClick={() => setOpen(false)}>
            <Link role="menuitem" href="/tai-khoan/ho-so">Hồ sơ cá nhân</Link>
            <Link role="menuitem" href="/tai-khoan/muc-tieu">Mục tiêu học tập</Link>
            <Link role="menuitem" href="/tai-khoan/bao-mat">Bảo mật &amp; thiết bị</Link>
            <Link role="menuitem" href="/tai-khoan/tien-do">Dashboard tiến độ</Link>
            {isContributor && <Link role="menuitem" href="/dong-gop">Đóng góp của tôi</Link>}
            {isStaff && <Link role="menuitem" href="/quan-tri">Khu quản trị</Link>}
            <button role="menuitem" type="button" className={s.logout} onClick={onOpenLogout}>
              Đăng xuất
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
