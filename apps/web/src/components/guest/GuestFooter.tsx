import Link from 'next/link';
import { TERMS_URL } from '@/lib/links';
import s from './GuestFooter.module.css';

/** Footer trang khách (SCR01, SCR47, SCR49). Trang đang mở thì mục tương ứng không là liên kết. */
export function GuestFooter({ current, className, style }: { current?: 'about' | 'support'; className?: string; style?: React.CSSProperties }) {
  return (
    <footer className={`${s.footer} ${className ?? ''}`} style={style}>
      <div className={s.brand}>
        <div className={s.brandMark}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/figma/logo-pen.svg" alt="" width={102} height={42} />
          <span>IELTS4U</span>
        </div>
        <p>Nền tảng ôn luyện &amp; thi thử IELTS thông minh cùng AI</p>
      </div>
      <div className={s.col} style={{ width: 139 }}>
        <h3>Thông tin</h3>
        {current === 'about' ? <p>Về chúng tôi</p> : <Link href="/ve-chung-toi">Về chúng tôi</Link>}
        <a href={TERMS_URL} target="_blank" rel="noopener noreferrer">Điều khoản dịch vụ</a>
      </div>
      <div className={s.col} style={{ width: 198 }}>
        <h3>{current === 'support' ? 'Hỗ trợ & liên hệ' : <Link href="/ho-tro">Hỗ trợ &amp; liên hệ</Link>}</h3>
        <p>Email: hotro@ielts4u.vn</p>
        <p>SĐT: +84 123 456 789</p>
      </div>
    </footer>
  );
}
