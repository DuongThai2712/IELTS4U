'use client';
import { useCallback, useEffect, useState } from 'react';
import { AccountShell } from '@/components/account/AccountShell';
import { SandDialog } from '@/components/SandDialog';
import { api, ApiError } from '@/lib/api';
import s from './page.module.css';

interface Sess { id: string; device: string; location: string | null; ip: string; last_active_at: string; is_current: boolean }

const MAX = 3;
const isMobile = (d: string) => /iOS|Android|iPhone|iPad/i.test(d);
function ago(iso: string): string {
  const sec = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (sec < 120) return 'Đang hoạt động';
  if (sec < 3600) return `${Math.floor(sec / 60)} phút trước`;
  if (sec < 86400) return `${Math.floor(sec / 3600)} giờ trước`;
  return `${Math.floor(sec / 86400)} ngày trước`;
}

/** SCR11 Bảo mật & thiết bị — tối đa 3 thiết bị (X1). MD01 (tất cả thiết bị khác), MD02/MD03 (1 thiết bị). */
export default function SecurityPage() {
  const [list, setList] = useState<Sess[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);
  const [target, setTarget] = useState<Sess | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api<{ data: Sess[] }>('/me/sessions').then((r) => setList(r.data), () => setError('Không tải được danh sách thiết bị. Vui lòng thử lại.')), []);
  useEffect(() => {
    void load();
  }, [load]);

  async function revoke(path: string) {
    setBusy(true);
    try {
      await api(path, { method: 'DELETE' });
      await load();
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Đã xảy ra lỗi. Vui lòng thử lại.');
    } finally {
      setBusy(false);
      setConfirmAll(false);
      setTarget(null);
    }
  }

  const sorted = list ? [...list].sort((a, b) => Number(b.is_current) - Number(a.is_current)) : [];
  const single = sorted.length === 1;

  return (
    <AccountShell>
      <div className={s.wrap}>
        <h2 className={s.h2}>Thiết bị đang đăng nhập</h2>
        {list &&
          (single ? (
            <p className={`${s.sub} ${s.subSingle}`}>Đăng xuất những thiết bị bạn không nhận ra</p>
          ) : (
            <p className={s.sub}>
              Tối đa {MAX} thiết bị (đang dùng {sorted.length}/{MAX}). Đăng nhập trên thiết bị thứ {MAX + 1} sẽ tự đăng xuất phiên cũ nhất.
            </p>
          ))}
        {list && !single && (
          <button type="button" className={s.all} onClick={() => setConfirmAll(true)}>
            Đăng xuất tất cả thiết bị khác
          </button>
        )}
        <div className={s.list}>
          {sorted.map((d) => (
            <div key={d.id} className={s.card}>
              <span className={s.kind}>{isMobile(d.device) ? 'Mobile' : 'PC'}</span>
              <div className={s.info}>
                <span className={s.device}>{d.device}</span>
                <span className={s.meta}>{d.location ? `${d.location} · ` : ''}IP {d.ip}</span>
                <span className={s.last}>
                  <span>Hoạt động gần nhất:</span>
                  <span className={d.is_current || ago(d.last_active_at) === 'Đang hoạt động' ? s.active : s.ago}>{d.is_current ? 'Đang hoạt động' : ago(d.last_active_at)}</span>
                </span>
              </div>
              {d.is_current ? (
                <span className={s.mine}>Thiết bị này</span>
              ) : (
                <button type="button" className={s.out} onClick={() => setTarget(d)}>
                  Đăng xuất
                </button>
              )}
            </div>
          ))}
          {single && <div className={s.only}>Bạn chỉ đang đăng nhập ở thiết bị này</div>}
        </div>
        {/* Ghi nguồn bắt buộc của DB-IP Lite (CC BY 4.0) — chủ dự án duyệt vòng 19. Chỉ hiện khi có vị trí. */}
        {sorted.some((d) => d.location) && (
          <p className={s.attribution}>
            <a href="https://db-ip.com" target="_blank" rel="noopener noreferrer">IP Geolocation by DB-IP</a>
          </p>
        )}
        {error && (
          <p className={s.error} role="alert">
            {error}
          </p>
        )}
      </div>
      <SandDialog
        open={confirmAll}
        onClose={() => setConfirmAll(false)}
        busy={busy}
        title="ĐĂNG XUẤT TẤT CẢ CÁC THIẾT BỊ KHÁC?"
        text={
          <>
            Đăng xuất <b>tất cả thiết bị khác</b>? Chỉ thiết bị này được giữ lại.
          </>
        }
        actions={[
          { label: 'Hủy', kind: 'outline', onClick: () => setConfirmAll(false) },
          { label: 'Đăng xuất', kind: 'primary', loading: busy, loadingLabel: 'Đang đăng xuất...', onClick: () => revoke('/me/sessions?scope=others') },
        ]}
      />
      <SandDialog
        open={target !== null}
        onClose={() => setTarget(null)}
        busy={busy}
        title="ĐĂNG XUẤT THIẾT BỊ?"
        text={
          <>
            Đăng xuất thiết bị <b>{target?.device}?</b> Thiết bị này sẽ phải đăng nhập lại.
          </>
        }
        actions={[
          { label: 'Hủy', kind: 'outline', onClick: () => setTarget(null) },
          { label: 'Đăng xuất', kind: 'primary', loading: busy, loadingLabel: 'Đang đăng xuất...', onClick: () => revoke(`/me/sessions/${encodeURIComponent(target!.id)}`) },
        ]}
      />
    </AccountShell>
  );
}
