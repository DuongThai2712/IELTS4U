'use client';
import { Modal } from '@/components/Modal';
import type { Role } from '@/lib/auth';
import { ROLE_LABEL, ROLE_PERMS, ROLES } from '@/lib/roles';
import s from './RoleConfirm.module.css';

/* eslint-disable @next/next/no-img-element */
/** MD2 · Xác nhận đổi vai trò. */
export function RoleConfirm({ open, name, from, to, busy, error, onCancel, onConfirm }: { open: boolean; name: string; from: Role; to: Role; busy: boolean; error: string; onCancel: () => void; onConfirm: () => void }) {
  const up = ROLES.indexOf(to) > ROLES.indexOf(from);
  const diff = up ? ROLE_PERMS[to].filter((p) => !ROLE_PERMS[from].includes(p)) : ROLE_PERMS[from].filter((p) => !ROLE_PERMS[to].includes(p));
  const high = to === 'MODERATOR' || to === 'ADMIN';
  return (
    <Modal open={open} onClose={onCancel} label="Đổi vai trò người dùng" busy={busy}>
      <div className={s.box}>
        <h2 className={s.title}>ĐỔI VAI TRÒ NGƯỜI DÙNG</h2>
        <div className={s.content}>
          <div className={s.user}>
            <div className={s.who}>
              <span className={s.icon}><img src="/figma/admin/user.svg" alt="" width={24} height={24} /></span>
              <div>
                <div className={s.name}>{name}</div>
                <div className={s.sub}>Thay đổi vai trò cho người dùng</div>
              </div>
            </div>
            <div className={s.flow}>
              <span className={s.from}><span>Từ</span><span>{ROLE_LABEL[from]}</span></span>
              <img src="/figma/admin/arrow-right.svg" alt="" width={16} height={16} />
              <span className={s.to}><span>Đến</span><span>{ROLE_LABEL[to]}</span></span>
            </div>
          </div>
          {diff.length > 0 && (
            <div className={s.perms}>
              <h3>{up ? 'Quyền được thêm:' : 'Quyền bị gỡ:'}</h3>
              <ul>
                {diff.map((p) => (
                  <li key={p}><img src="/figma/admin/check-circle.svg" alt="" width={20} height={20} />{p}</li>
                ))}
              </ul>
            </div>
          )}
          {high && (
            <div className={s.warn}>
              <span className={s.warnIcon}><img src="/figma/admin/alert-triangle.svg" alt="" width={24} height={24} /></span>
              <p>Vai trò này có quyền cao. Chỉ cấp cho người tin cậy.</p>
            </div>
          )}
        </div>
        {error && <p className={s.err} role="alert">{error}</p>}
        <div className={s.actions}>
          <button type="button" className={s.cancel} onClick={onCancel} disabled={busy}>Hủy</button>
          <button type="button" className={s.ok} onClick={onConfirm} disabled={busy} aria-busy={busy || undefined}>Xác nhận</button>
        </div>
      </div>
    </Modal>
  );
}
