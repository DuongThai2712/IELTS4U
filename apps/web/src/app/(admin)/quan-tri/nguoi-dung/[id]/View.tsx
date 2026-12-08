'use client';
import { usePathSegment } from '@/lib/route';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/Button';
import { StateInner } from '@/components/state/StateScreen';
import { api, ApiError } from '@/lib/api';
import { useAuth, type Role } from '@/lib/auth';
import { relTime, ROLE_LABEL, ROLE_PERMS, ROLES, vnDate } from '@/lib/roles';
import { RoleConfirm } from '@/components/admin/RoleConfirm';
import s from './page.module.css';

/* eslint-disable @next/next/no-img-element */
interface Detail { id: string; full_name: string; email: string; role: Role; created_at: string; last_active_at: string | null; contributions_count: number; avatar_url?: string | null }

/** SCR13 Chi tiết người dùng + MD2. */
export default function UserDetailPageView() {
  const id = usePathSegment(2);
  const { me } = useAuth();
  const router = useRouter();
  const [u, setU] = useState<Detail | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'not-found' | 'error'>('loading');
  const [next, setNext] = useState<Role>('USER');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    api<Detail>(`/admin/users/${encodeURIComponent(id)}`)
      .then((d) => (setU(d), setNext(d.role), setState('ok')))
      .catch((e) => setState(e instanceof ApiError && e.status === 404 ? 'not-found' : 'error'));
  }, [id]);

  if (state === 'loading') return <StateInner kind="loading" />;
  if (state !== 'ok' || !u || !me) return <StateInner kind={state === 'not-found' ? 'not-found' : 'error'} />;

  // Moderator chỉ đổi User ↔ Contributor; không ai tự đổi vai trò của mình (API cũng chặn).
  const basic: Role[] = ['USER', 'CONTRIBUTOR'];
  const allowed: Role[] = u.id === me.id ? [] : me.role === 'ADMIN' ? ROLES : me.role === 'MODERATOR' && basic.includes(u.role) ? basic : [];
  const options = allowed.length ? allowed : [u.role];

  async function save() {
    if (!u) return;
    setBusy(true);
    setErr('');
    try {
      const d = await api<Detail>(`/admin/users/${encodeURIComponent(u.id)}/role`, { method: 'PATCH', body: { role: next } });
      setU({ ...u, role: d.role });
      setConfirm(false);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Không thể đổi vai trò. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={s.wrap}>
      <h1 className={s.title}>Chi tiết người dùng</h1>
      <section className={s.card}>
        <img className={s.photo} src={u.avatar_url || '/figma/admin/big-avatar.svg'} alt="" width={166} height={166} />
        <p className={`${s.t} ${s.name}`}>{u.full_name}</p>
        <p className={`${s.t} ${s.email}`}>Email: {u.email}</p>
        <p className={`${s.t} ${s.created}`}>Ngày tạo: {vnDate(u.created_at)}</p>
        <p className={`${s.t} ${s.contrib}`}>Đã đóng góp: {u.contributions_count} nội dung</p>
        <span className={s.dot}>·</span>
        <span className={s.last}>Hoạt động gần nhất: {relTime(u.last_active_at)}</span>
        <span className={s.curLabel}>VAI TRÒ HIỆN TẠI</span>
        <span className={s.curRole} />
        <span className={s.curRoleText}>{ROLE_LABEL[u.role]}</span>
      </section>

      <section className={s.panel} aria-labelledby="role-title">
        <h2 id="role-title" className={s.panelTitle}>Đổi vai trò</h2>
        <span className={s.panelLine} />
        <label htmlFor="new-role" className={s.newLabel}>Vai trò mới: </label>
        <div className={s.selBox}>
          <select id="new-role" value={next} onChange={(e) => setNext(e.target.value as Role)} disabled={!allowed.length}>
            {options.map((r) => (
              <option key={r} value={r}>{ROLE_LABEL[r]}</option>
            ))}
          </select>
          <img src="/figma/admin/caret-down-outline.svg" alt="" width={30} height={30} />
        </div>
        <button type="button" className={s.save} disabled={next === u.role} onClick={() => (setErr(''), setConfirm(true))}>Lưu vai trò</button>
        <div className={s.back}>
          <Button variant="Ghost" size="S" width={156} onClick={() => router.push('/quan-tri/nguoi-dung')}>Quay lại</Button>
        </div>
        <p className={s.note}>Lưu ý: Nút &quot;Lưu vai trò&quot; chỉ khả dụng khi bạn chọn một vai trò khác.</p>
      </section>

      <div className={s.permsBox} />
      <h2 className={s.permsTitle}>Quyền của vai trò<span>{` “${ROLE_LABEL[next]}”`}</span></h2>
      <ul className={s.perms}>
        {ROLE_PERMS[next].map((p) => (
          <li key={p}><img src="/figma/admin/circle-tick.svg" alt="" width={20.25} height={20.23} />{p}</li>
        ))}
      </ul>

      <RoleConfirm open={confirm} name={u.full_name} from={u.role} to={next} busy={busy} error={err} onCancel={() => setConfirm(false)} onConfirm={save} />
    </div>
  );
}
