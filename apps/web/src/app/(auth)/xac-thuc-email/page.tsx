'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { StatusShell } from '@/components/auth/StatusShell';
import { Button } from '@/components/Button';
import { api } from '@/lib/api';
import s from './page.module.css';

/** SCR05 Kết quả xác thực (108:377 thành công, 108:411 thất bại). */
function Verify() {
  const router = useRouter();
  const params = useSearchParams();
  const [state, setState] = useState<'pending' | 'ok' | 'fail'>('pending');
  const [count, setCount] = useState(3);
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const token = params.get('token');
    // Xóa token khỏi thanh địa chỉ để không lọt vào lịch sử/Referer.
    window.history.replaceState(null, '', '/xac-thuc-email');
    if (!token) return setState('fail');
    api('/auth/verify-email', { method: 'POST', body: { token } }).then(() => setState('ok'), () => setState('fail'));
  }, [params]);

  useEffect(() => {
    if (state !== 'ok') return;
    if (count === 0) return router.replace('/thiet-lap-muc-tieu');
    const t = setTimeout(() => setCount((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [state, count, router]);

  async function resend() {
    // Có vé đăng ký trong tab này → gửi lại rồi về SCR04. Không có → về đăng nhập (SCR02 có "Gửi lại email xác thực").
    let reg: { ticket: string } | null = null;
    try {
      reg = JSON.parse(sessionStorage.getItem('ielts4u.reg') ?? 'null');
    } catch {
      /* bỏ qua */
    }
    if (!reg) return router.push('/dang-nhap');
    await api('/auth/verify-email/resend', { method: 'POST', body: { registration_ticket: reg.ticket } }).catch(() => null);
    router.push('/dang-ky/kiem-tra-email');
  }

  if (state === 'pending') return null;
  if (state === 'ok')
    return (
      <StatusShell circle="/figma/circle-green-180.svg" icon="/figma/icon-user-check.svg" title="TÀI KHOẢN ĐÃ ĐƯỢC KÍCH HOẠT">
        <p className={s.auto}>Tự chuyển sau {count} giây...</p>
        <div className={s.btn}>
          <Button size="S" width={300} onClick={() => router.replace('/thiet-lap-muc-tieu')}>
            Tiếp tục
          </Button>
        </div>
      </StatusShell>
    );
  return (
    <StatusShell circle="/figma/circle-red-180.svg" icon="/figma/icon-person-error.svg" title="LIÊN KẾT ĐÃ HẾT HẠN HOẶC KHÔNG HỢP LỆ" sub="Hãy yêu cầu gửi lại email xác thực">
      <div className={s.btnFail}>
        <Button size="M" width={543} onClick={resend}>
          Gửi lại email
        </Button>
      </div>
    </StatusShell>
  );
}

export default function VerifyPage() {
  return (
    <Suspense>
      <Verify />
    </Suspense>
  );
}
