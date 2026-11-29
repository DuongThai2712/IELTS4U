import s from './Toast.module.css';

/** Toast đặt theo vị trí tương đối mà prototype Figma quy định. */
export function Toast({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div role="status" className={s.toast} style={style}>
      {children}
    </div>
  );
}
