'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { LockDialog } from '@/components/admin/LockDialog';
import { RoleConfirm } from '@/components/admin/RoleConfirm';
import { StateInner } from '@/components/state/StateScreen';
import { api, apiDownload, ApiError } from '@/lib/api';
import { useAuth, type Role } from '@/lib/auth';
import { avatarSwatch, relTime, ROLE_LABEL, ROLES, vnDate } from '@/lib/roles';
import s from './page.module.css';

/* eslint-disable @next/next/no-img-element */
interface Row { id: string; full_name: string; email: string; role: Role; status: string; created_at: string; last_active_at: string | null }

/** "Dữ liệu mẫu" (chủ dự án, vòng 20): (b) chọn cột hiển thị + (c) sửa nhanh trên bảng. Lựa chọn cột nhớ theo trình duyệt. */
type Col = 'email' | 'role' | 'created' | 'last';
const COLS: { k: Col; label: string }[] = [
  { k: 'email', label: 'Email' },
  { k: 'role', label: 'Vai trò' },
  { k: 'created', label: 'Ngày tạo' },
  { k: 'last', label: 'Hoạt động gần nhất' },
];
const COLS_KEY = 'ielts4u.admin.users.cols';
function loadCols(): Record<Col, boolean> {
  const all = { email: true, role: true, created: true, last: true };
  try {
    return { ...all, ...(JSON.parse(localStorage.getItem(COLS_KEY) ?? '{}') as Partial<Record<Col, boolean>>) };
  } catch {
    return all;
  }
}
interface Meta { page: number; page_size: number; total: number; total_pages: number; counts_by_role: Record<Role | 'total', number> }

const SORTS = [
  { v: 'created_at:desc', label: 'Mới tạo trước' },
  { v: 'created_at:asc', label: 'Cũ tạo trước' },
  { v: 'full_name:asc', label: 'Tên A → Z' },
  { v: 'full_name:desc', label: 'Tên Z → A' },
];
const SIZES = [8, 10, 20, 50];

/** Dãy số trang: 1 2 3 … N (như Figma). */
function pageList(cur: number, total: number): (number | '…')[] {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set([1, 2, 3, cur - 1, cur, cur + 1, total].filter((n) => n >= 1 && n <= total));
  const arr = [...set].sort((a, b) => a - b);
  const out: (number | '…')[] = [];
  arr.forEach((n, i) => {
    if (i && n - arr[i - 1] > 1) out.push('…');
    out.push(n);
  });
  return out;
}

function UsersPage() {
  const { me } = useAuth();
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get('q') ?? '');
  const [qDebounced, setQDebounced] = useState(q);
  const [role, setRole] = useState<Role | ''>('');
  const [sort, setSort] = useState('created_at:desc');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [error, setError] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [panel, setPanel] = useState(false);
  const [cols, setCols] = useState<Record<Col, boolean>>({ email: true, role: true, created: true, last: true });
  const [quick, setQuick] = useState(false);
  const [roleEdit, setRoleEdit] = useState<{ u: Row; to: Role } | null>(null);
  const [roleBusy, setRoleBusy] = useState(false);
  const [roleErr, setRoleErr] = useState('');
  const [lockUser, setLockUser] = useState<Row | null>(null);
  const [reload, setReload] = useState(0);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => setCols(loadCols()), []);
  useEffect(() => {
    if (!panel) return;
    const h = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !panelRef.current?.contains(e.target as Node)) setPanel(false);
    };
    document.addEventListener('mousedown', h);
    document.addEventListener('keydown', h);
    return () => {
      document.removeEventListener('mousedown', h);
      document.removeEventListener('keydown', h);
    };
  }, [panel]);
  function toggleCol(k: Col) {
    const next = { ...cols, [k]: !cols[k] };
    setCols(next);
    try {
      localStorage.setItem(COLS_KEY, JSON.stringify(next));
    } catch {
      /* bỏ qua */
    }
  }
  /** Vai trò mà người đang thao tác được phép đặt cho u (giống SCR13 và API). */
  const allowedRoles = (u: Row): Role[] => {
    if (!me || u.id === me.id) return [];
    if (me.role === 'ADMIN') return ROLES;
    const basic: Role[] = ['USER', 'CONTRIBUTOR'];
    return me.role === 'MODERATOR' && basic.includes(u.role) ? basic : [];
  };
  async function saveRole() {
    if (!roleEdit) return;
    setRoleBusy(true);
    setRoleErr('');
    try {
      await api(`/admin/users/${encodeURIComponent(roleEdit.u.id)}/role`, { method: 'PATCH', body: { role: roleEdit.to } });
      setRoleEdit(null);
      setReload((n) => n + 1);
    } catch (e) {
      setRoleErr(e instanceof ApiError ? e.message : 'Không thể đổi vai trò. Vui lòng thử lại.');
    } finally {
      setRoleBusy(false);
    }
  }

  useEffect(() => {
    const t = setTimeout(() => setQDebounced(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => setPage(1), [qDebounced, role, sort, size]);

  const query = useCallback(() => {
    const p = new URLSearchParams({ sort, page: String(page), page_size: String(size) });
    if (qDebounced) p.set('q', qDebounced);
    if (role) p.set('role', role);
    return p;
  }, [qDebounced, role, sort, page, size]);

  useEffect(() => {
    let alive = true;
    setError(false);
    api<{ data: Row[]; meta: Meta }>(`/admin/users?${query()}`)
      .then((r) => alive && (setRows(r.data), setMeta(r.meta)))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [query, reload]);

  async function exportXlsx() {
    setExporting(true);
    try {
      const p = query();
      p.delete('page');
      p.delete('page_size');
      const { blob, filename } = await apiDownload(`/admin/users/export?format=xlsx&${p}`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      if (!(e instanceof ApiError)) throw e;
    } finally {
      setExporting(false);
    }
  }

  if (error && !rows) return <StateInner kind="error" />;
  const c = meta?.counts_by_role;
  const actWide = quick && me?.role === 'ADMIN';
  const from = meta && meta.total ? (meta.page - 1) * meta.page_size + 1 : 0;
  const to = meta ? Math.min(meta.page * meta.page_size, meta.total) : 0;

  return (
    <div className={s.body}>
      <div className={s.crumb}>Người dùng</div>
      <div className={s.titleRow}>
        <div>
          <h1 className={s.title}>Người dùng</h1>
          <p className={s.desc}>Quản lý tài khoản, vai trò và hoạt động của người dùng IELTS4U.</p>
        </div>
        {/* Xuất danh sách: API chỉ cho Admin. */}
        {me?.role === 'ADMIN' && (
          <button type="button" className={s.export} onClick={exportXlsx} disabled={exporting} aria-busy={exporting || undefined}>
            <img src="/figma/admin/download.svg" alt="" width={16} height={16} />
            Xuất danh sách
          </button>
        )}
      </div>
      <div className={s.divider} />
      <div className={s.stats}>
        {([['Tổng người dùng', 'total'], ['User', 'USER'], ['Contributor', 'CONTRIBUTOR'], ['Moderator', 'MODERATOR'], ['Admin', 'ADMIN']] as const).map(([label, k]) => (
          <div key={k} className={s.stat}>
            <span>{label}</span>
            <strong>{c ? c[k] : 0}</strong>
          </div>
        ))}
      </div>
      <div className={s.filters}>
        <label className={s.searchBox}>
          <img src="/figma/admin/search.svg" alt="" width={16} height={16} />
          <input type="search" placeholder="Tìm theo tên / email..." value={q} onChange={(e) => setQ(e.target.value)} aria-label="Tìm theo tên hoặc email" maxLength={100} />
        </label>
        <div className={s.select} style={{ width: 160 }}>
          <select value={role} onChange={(e) => setRole(e.target.value as Role | '')} aria-label="Lọc theo vai trò">
            <option value="">Vai trò: Tất cả</option>
            {ROLES.map((r) => (
              <option key={r} value={r}>Vai trò: {ROLE_LABEL[r]}</option>
            ))}
          </select>
          <img src="/figma/admin/chevron-down.svg" alt="" width={14} height={14} />
        </div>
        <div className={s.select} style={{ width: 180 }}>
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sắp xếp">
            {SORTS.map((o) => (
              <option key={o.v} value={o.v}>{o.label}</option>
            ))}
          </select>
          <img src="/figma/admin/chevron-down.svg" alt="" width={14} height={14} />
        </div>
        <div className={s.spacer} />
        <div className={s.sampleWrap} ref={panelRef}>
          <button type="button" className={s.sample} aria-haspopup="dialog" aria-expanded={panel} onClick={() => setPanel(!panel)}>
            <img src="/figma/admin/sliders.svg" alt="" width={16} height={16} />
            Dữ liệu mẫu
          </button>
          {panel && (
            <div className={s.panel} role="dialog" aria-label="Dữ liệu mẫu">
              <p className={s.panelSec}>HIỂN THỊ CỘT</p>
              {COLS.map((c) => (
                <label key={c.k} className={s.check}>
                  <input type="checkbox" checked={cols[c.k]} onChange={() => toggleCol(c.k)} />
                  {c.label}
                </label>
              ))}
              <div className={s.panelRule} />
              <p className={s.panelSec}>CHỈNH SỬA</p>
              <label className={s.check}>
                <input type="checkbox" checked={quick} onChange={() => setQuick(!quick)} />
                Sửa nhanh trên bảng
              </label>
              <p className={s.panelHint}>Đổi vai trò ngay trên bảng{me?.role === 'ADMIN' ? ', khóa / mở khóa tài khoản' : ''}.</p>
            </div>
          )}
        </div>
      </div>
      <div className={s.table}>
        <div className={s.thead} role="row">
          <div className={s.cNo}>#</div>
          <div className={s.cName}>Người dùng</div>
          {cols.email && <div className={s.cEmail}>Email</div>}
          {cols.role && <div className={s.cRole}>Vai trò</div>}
          {cols.created && <div className={s.cDate}>Ngày tạo</div>}
          <div className={s.cLast}>{cols.last ? 'Hoạt động gần nhất' : '\u200b'}</div>
          <div className={`${s.cAct} ${actWide ? s.cActWide : ''}`}>{'\u200b'}</div>
        </div>
        {rows && rows.length === 0 ? (
          <div className={s.empty}>Không tìm thấy người dùng phù hợp</div>
        ) : (
          <div>
            {(rows ?? []).map((u) => (
              <div key={u.id} className={s.row}>
                <div className={s.cNo}><img src={avatarSwatch(u.id)} alt="" /></div>
                <div className={s.cName}>{u.full_name}</div>
                {cols.email && <div className={s.cEmail}>{u.email}</div>}
                {cols.role && (
                  <div className={s.cRole}>
                    {quick && allowedRoles(u).length ? (
                      <select className={`${s.badge} ${s[u.role]} ${s.roleSel}`} value={u.role} onChange={(e) => (setRoleErr(''), setRoleEdit({ u, to: e.target.value as Role }))} aria-label={`Vai trò của ${u.full_name}`}>
                        {allowedRoles(u).map((r) => (
                          <option key={r} value={r}>{ROLE_LABEL[r]}</option>
                        ))}
                      </select>
                    ) : (
                      <span className={`${s.badge} ${s[u.role]}`}>{ROLE_LABEL[u.role]}</span>
                    )}
                  </div>
                )}
                {cols.created && <div className={s.cDate}>{vnDate(u.created_at)}</div>}
                <div className={s.cLast}>{cols.last ? relTime(u.last_active_at) : ''}</div>
                <div className={`${s.cAct} ${actWide ? s.cActWide : ''}`}>
                  {actWide && u.id !== me?.id && (
                    <button type="button" className={s.lock} onClick={() => setLockUser(u)}>{u.status === 'LOCKED' ? 'Mở khóa' : 'Khóa'}</button>
                  )}
                  <Link href={`/quan-tri/nguoi-dung/${u.id}`} className={s.view} aria-label={`Xem ${u.full_name}`}>Xem</Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      {meta && meta.total > 0 && (
        <div className={s.pager}>
          <span className={s.pagerInfo}>Hiển thị {from}–{to} trên {meta.total} người dùng</span>
          <div className={s.pages}>
            <button type="button" className={`${s.pg} ${s.pgArrow}`} disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Trang trước">
              <img src="/figma/admin/chevron-left.svg" alt="" width={14} height={14} />
            </button>
            {pageList(page, meta.total_pages).map((n, i) =>
              n === '…' ? <span key={`d${i}`} className={s.dots}>...</span> : (
                <button type="button" key={n} className={`${s.pg} ${n === page ? s.pgOn : ''}`} aria-current={n === page ? 'page' : undefined} onClick={() => setPage(n)}>{n}</button>
              ),
            )}
            <button type="button" className={`${s.pg} ${s.pgArrow}`} disabled={page >= meta.total_pages} onClick={() => setPage(page + 1)} aria-label="Trang sau">
              <img src="/figma/admin/chevron-right.svg" alt="" width={14} height={14} />
            </button>
            <div className={`${s.select} ${s.sizeSel}`}>
              <select value={size} onChange={(e) => setSize(Number(e.target.value))} aria-label="Số dòng mỗi trang">
                {SIZES.map((n) => (
                  <option key={n} value={n}>{n} dòng/trang</option>
                ))}
              </select>
              <img src="/figma/admin/chevron-down-sm.svg" alt="" width={12} height={12} />
            </div>
          </div>
        </div>
      )}
      {roleEdit && (
        <RoleConfirm open name={roleEdit.u.full_name} from={roleEdit.u.role} to={roleEdit.to} busy={roleBusy} error={roleErr} onCancel={() => setRoleEdit(null)} onConfirm={saveRole} />
      )}
      <LockDialog user={lockUser} onClose={() => setLockUser(null)} onDone={() => setReload((n) => n + 1)} />
    </div>
  );
}

export default function Page() {
  return (
    <Suspense>
      <UsersPage />
    </Suspense>
  );
}
