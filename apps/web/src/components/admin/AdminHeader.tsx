'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { AdminSearch } from '@/components/m5/AdminSearch';
import { useAuth } from '@/lib/auth';
import s from './AdminHeader.module.css';

const I = (n: string) => `/figma/admin/${n}.svg`;
/* eslint-disable @next/next/no-img-element */

function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) close();
    };
    document.addEventListener('mousedown', h);
    document.addEventListener('keydown', h);
    return () => {
      document.removeEventListener('mousedown', h);
      document.removeEventListener('keydown', h);
    };
  }, [open, close]);
  return ref;
}

/** Chữ trên ô avatar khi chưa có ảnh: tên gọi (từ cuối của họ tên), tối đa 3 ký tự — Figma mẫu "Ava". */
const short = (name: string) => (name.trim().split(/\s+/).pop() ?? '').slice(0, 3);

/** Header B của khu quản trị + DD10 (menu Nội dung) + DD12 (menu tài khoản). */
export function AdminHeader({ onOpenLogout }: { onOpenLogout: () => void }) {
  const { me } = useAuth();
  const path = usePathname();
  const [menu, setMenu] = useState<'content' | 'account' | 'reports' | null>(null);
  const [searching, setSearching] = useState(false);
  const close = () => setMenu(null);
  const contentRef = useDismiss(menu === 'content', close);
  const accountRef = useDismiss(menu === 'account', close);
  const reportsRef = useDismiss(menu === 'reports', close);
  const on = (p: string) => (path.startsWith(p) ? s.active : '');
  // Số tài liệu chờ người này duyệt (Module 2). Số thông báo: chưa có module thông báo — ẩn khi bằng 0.
  const [pending, setPending] = useState(0);
  useEffect(() => {
    api<{ meta: { counts_by_type: { all: number } } }>('/mod/queue?page_size=1')
      .then((r) => setPending(r.meta.counts_by_type.all))
      .catch(() => setPending(0));
  }, [path]);
  const notifications = 0;

  return (
    <header className={s.header}>
      <Link href="/quan-tri" className={s.logo} aria-label="IELTS4U – khu quản trị">
        <img src={I('logo')} alt="" />
        <span className={s.logoText}>IELTS4U</span>
      </Link>
      <span className={s.chip}>QUẢN TRỊ</span>
      <nav style={{ display: 'contents' }} aria-label="Điều hướng quản trị">
        <Link href="/quan-tri/tong-quan" className={`${s.item} ${s.overview} ${on('/quan-tri/tong-quan')}`}>
          <img src={I('nav-overview')} alt="" width={18} height={18} />Tổng quan
        </Link>
        <Link href="/quan-tri/bai-thi" className={`${s.item} ${s.exams} ${on('/quan-tri/bai-thi')}`}>
          <img src={I('nav-exams')} alt="" width={18} height={18} />Bài thi
        </Link>
        <Link href="/quan-tri/nguoi-dung" className={`${s.item} ${s.users} ${on('/quan-tri/nguoi-dung')}`}>
          <img src={I('nav-users')} alt="" width={18} height={18} />Người dùng
        </Link>
        <div className={s.wrap} ref={contentRef}>
          <button type="button" className={`${s.item} ${s.content} ${on('/quan-tri/noi-dung')}`} aria-haspopup="menu" aria-expanded={menu === 'content'} onClick={() => setMenu(menu === 'content' ? null : 'content')}>
            <img src={I('nav-content')} alt="" width={18} height={18} />Nội dung
            {pending > 0 && <span className={s.count}>{pending}</span>}
            <img src={I('nav-content-caret')} alt="" width={14} height={14} />
          </button>
          {menu === 'content' && (
            <div className={`${s.menu} ${s.contentMenu}`} role="menu" onClick={close}>
              <Link role="menuitem" href="/quan-tri/noi-dung/hang-cho">Hàng chờ duyệt</Link>
              <Link role="menuitem" href="/quan-tri/noi-dung/thu-vien">Thư viện nội dung</Link>
              <Link role="menuitem" href="/quan-tri/noi-dung/khoa-hoc">Quản lý khóa học</Link>
              <Link role="menuitem" href="/quan-tri/noi-dung/bao-cao-vi-pham">Báo cáo vi phạm</Link>
              <Link role="menuitem" href="/quan-tri/noi-dung/soan-de">Soạn đề thi</Link>
            </div>
          )}
        </div>
        <div className={s.wrap} ref={reportsRef}>
          <button type="button" className={`${s.item} ${s.reports} ${on('/quan-tri/bao-cao')}`} aria-haspopup="menu" aria-expanded={menu === 'reports'} onClick={() => setMenu(menu === 'reports' ? null : 'reports')}>
            <img src={I('nav-reports')} alt="" width={18} height={18} />
            <span>Báo cáo</span>
            <img src={I('nav-reports-caret')} alt="" width={14} height={14} />
          </button>
          {menu === 'reports' && (
            <div className={s.reportsMenu} role="menu" onClick={close}>
              <Link role="menuitem" href="/quan-tri/bao-cao/he-thong"><b>Hệ thống</b><span>Người dùng, bài nộp, hoạt động chung</span></Link>
              <Link role="menuitem" href="/quan-tri/bao-cao/dong-gop"><b>Nội dung đóng góp</b><span>Thống kê Contributor và tiến độ duyệt</span></Link>
              {me?.role === 'ADMIN' && <Link role="menuitem" href="/quan-tri/bao-cao/nhat-ky"><b>Nhật ký</b><span>Ai làm gì, vào lúc nào</span></Link>}
            </div>
          )}
        </div>
        <Link href="/quan-tri/cai-dat/bao-mat" className={`${s.item} ${s.settings} ${on('/quan-tri/cai-dat')}`}>
          <img src={I('nav-settings')} alt="" width={18} height={18} />Cài đặt
        </Link>
      </nav>
      {/* DD13 · Tìm kiếm quản trị: bấm ô tìm kiếm để mở. */}
      <div className={s.wrap}>
        <button type="button" className={s.search} aria-label="Tìm người dùng, nội dung" aria-haspopup="dialog" aria-expanded={searching} onClick={() => setSearching(true)}>
          <span className={s.searchBox} />
          <img src={I('search-small')} alt="" className={s.searchIcon} />
          <span className={s.searchText}>Tìm người dùng, nội dung...</span>
        </button>
        {searching && <AdminSearch onClose={() => setSearching(false)} />}
      </div>
      <Link href="/trang-chu" className={s.learner}>
        <span className={s.learnerBox} />
        <span className={s.learnerText}>Giao diện người học</span>
        <img src={I('learner-view')} alt="" width={16} height={16} />
      </Link>
      <Link href="/thong-bao" className={s.bell} aria-label="Thông báo">
        <img src={I('bell')} alt="" width={23} height={23} />
      </Link>
      <div className={s.wrap} ref={accountRef}>
        <button type="button" className={s.account} aria-label="Menu tài khoản" aria-haspopup="menu" aria-expanded={menu === 'account'} onClick={() => setMenu(menu === 'account' ? null : 'account')}>
          <span className={s.avatar}>{me?.avatar_url ? <img src={me.avatar_url} alt="" /> : short(me?.full_name ?? '')}</span>
          <img src={I('avatar-caret')} alt="" width={12} height={12} />
        </button>
        {menu === 'account' && (
          <div className={`${s.menu} ${s.accountMenu}`} role="menu" onClick={close}>
            <Link role="menuitem" href="/tai-khoan/ho-so">Hồ sơ cá nhân</Link>
            <Link role="menuitem" href="/tai-khoan/bao-mat">Bảo mật &amp; thiết bị</Link>
            <Link role="menuitem" href="/trang-chu">Giao diện người học</Link>
            <button role="menuitem" type="button" className={s.logout} onClick={onOpenLogout}>Đăng xuất</button>
          </div>
        )}
      </div>
      {notifications > 0 && <span className={s.notif}>{notifications}</span>}
    </header>
  );
}
