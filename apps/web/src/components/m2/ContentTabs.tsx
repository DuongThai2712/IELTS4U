'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import s from './ContentTabs.module.css';

const TABS: [string, string][] = [
  ['/quan-tri/noi-dung/hang-cho', 'Hàng chờ duyệt'],
  ['/quan-tri/noi-dung/thu-vien', 'Thư viện nội dung'],
  ['/quan-tri/noi-dung/bai-dang', 'Bài đăng'],
  ['/quan-tri/noi-dung/bao-cao-vi-pham', 'Báo cáo vi phạm'],
];

/** Tab con khu Nội dung (sub-tabs 145:343): mục đang mở chữ brand + gạch 2px; dưới là đường kẻ #e0d6c0 rộng 1440. */
export function ContentTabs() {
  const path = usePathname() ?? '';
  return (
    <>
      <nav className={s.tabs} aria-label="Khu nội dung">
        {TABS.map(([href, label]) => {
          const on = path.startsWith(href);
          return (
            <Link key={href} href={`${href}/`} className={on ? s.on : s.tab} aria-current={on ? 'page' : undefined}>
              {label}
            </Link>
          );
        })}
      </nav>
      <div className={s.divider} />
    </>
  );
}
