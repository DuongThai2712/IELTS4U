import { TopBar } from './TopBar';
import s from './StatusShell.module.css';

/** Khung màn trạng thái (SCR04, SCR05, SCR07 đã gửi, SCR08 hết hạn). */
export function StatusShell({ circle, icon, iconStyle, title, sub, subSize = 16, subSpacing, children }: {
  circle: string; icon: string; iconStyle?: React.CSSProperties; title: string; sub?: React.ReactNode; subSize?: number; subSpacing?: number; children?: React.ReactNode;
}) {
  return (
    <div className={s.page}>
      <div className={s.inner}>
        <TopBar />
        <div className={s.badge} aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={circle} alt="" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={icon} alt="" style={iconStyle} />
        </div>
        <h1 className={s.title}>{title}</h1>
        {sub && <p className={s.sub} style={{ fontSize: subSize, letterSpacing: subSpacing }}>{sub}</p>}
        {children}
      </div>
    </div>
  );
}
