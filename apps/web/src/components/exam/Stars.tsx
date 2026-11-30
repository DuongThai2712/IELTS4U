/** Hàng 5 sao (107×17, màu #F59E0B) — dùng đúng hình sao của Figma (frame 141), tô theo điểm trung bình. */
const STAR = 'M9.5 0L11.6329 6.56434H18.535L12.9511 10.6213L15.084 17.1857L9.5 13.1287L3.91604 17.1857L6.04892 10.6213L0.464963 6.56434H7.36712L9.5 0Z';

export function Stars({ value }: { value: number }) {
  return (
    <svg width="107" height="17.19" viewBox="0 0 107 17.19" aria-hidden>
      <defs>
        <clipPath id="stars-fill">
          <rect x="0" y="0" width={(Math.max(0, Math.min(5, value)) / 5) * 107} height="18" />
        </clipPath>
      </defs>
      {[0, 1, 2, 3, 4].map((i) => (
        <path key={`b${i}`} d={STAR} transform={`translate(${i * 22} 0)`} fill="none" stroke="#F59E0B" strokeWidth="1" />
      ))}
      <g clipPath="url(#stars-fill)">
        {[0, 1, 2, 3, 4].map((i) => (
          <path key={`f${i}`} d={STAR} transform={`translate(${i * 22} 0)`} fill="#F59E0B" />
        ))}
      </g>
    </svg>
  );
}
