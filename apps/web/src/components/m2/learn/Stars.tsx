/* eslint-disable @next/next/no-img-element */
import s from './Stars.module.css';

/** Hàng 5 sao (451:558): sao vàng #f59e0b, phần lẻ cắt theo điểm trung bình. */
export function Stars({ value, size = 15 }: { value: number; size?: number }) {
  const w = size * 1.0514;
  return (
    <span className={s.stars} style={{ gap: size * 0.45 }} role="img" aria-label={`${value} trên 5 sao`}>
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.max(0, Math.min(1, value - i));
        return (
          <span key={i} className={s.star} style={{ width: w, height: size }}>
            <img src="/figma/m2/k-tab-star.svg" alt="" width={w} height={size} className={s.empty} />
            <span className={s.full} style={{ width: `${fill * 100}%` }}><img src="/figma/m2/k-star.svg" alt="" width={w} height={size} /></span>
          </span>
        );
      })}
    </span>
  );
}
