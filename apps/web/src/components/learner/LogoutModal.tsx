'use client';
import { useState } from 'react';
import { Button } from '@/components/Button';
import { Modal } from '@/components/Modal';
import { useAuth } from '@/lib/auth';
import s from './LogoutModal.module.css';

export function LogoutModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { logout } = useAuth();
  const [busy, setBusy] = useState(false);
  return (
    <Modal open={open} onClose={onClose} label="Xác nhận đăng xuất" busy={busy}>
      <div className={s.box}>
        <h2 className={s.title}>Đăng xuất khỏi IELTS4U?</h2>
        <p className={s.text}>Phiên đăng nhập trên thiết bị này sẽ kết thúc. Bạn cần đăng nhập lại để tiếp tục học.</p>
        <div className={s.actions}>
          <Button variant="Secondary" onClick={onClose} disabled={busy}>
            Ở lại
          </Button>
          <Button variant="Secondary" className={s.logout} loading={busy} onClick={async () => (setBusy(true), await logout())}>
            Đăng xuất
          </Button>
        </div>
      </div>
    </Modal>
  );
}
