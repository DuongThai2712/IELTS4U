'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { StateInner } from '@/components/state/StateScreen';
import { api, apiDownload, ApiError } from '@/lib/api';
import { useAuth, type Role } from '@/lib/auth';
import { avatarSwatch, relTime, ROLE_LABEL, ROLES, vnDate } from '@/lib/roles';
import s from './page.module.css';

/* eslint-disable @next/next/no-img-element */
interface Row { id: string; full_name: string; email: string; role: Role; created_at: string; last_active_at: string | null }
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
  }, [query]);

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
        {/* "Dữ liệu mẫu": Figma chưa định nghĩa hành vi — chờ chủ dự án. */}
        <button type="button" className={s.sample}>
          <img src="/figma/admin/sliders.svg" alt="" width={16} height={16} />
          Dữ liệu mẫu
        </button>
      </div>
      <div className={s.table}>
        <div className={s.thead} role="row">
          <div className={s.cNo}>#</div>
          <div className={s.cName}>Người dùng</div>
          <div className={s.cEmail}>Email</div>
          <div className={s.cRole}>Vai trò</div>
          <div className={s.cDate}>Ngày tạo</div>
          <div className={s.cLast}>Hoạt động gần nhất</div>
          <div className={s.cAct}>{'​'}</div>
        </div>
        {rows && rows.length === 0 ? (
          <div className={s.empty}>Không tìm thấy người dùng phù hợp</div>
        ) : (
          <div>
            {(rows ?? []).map((u) => (
              <div key={u.id} className={s.row}>
                <div className={s.cNo}><img src={avatarSwatch(u.id)} alt="" /></div>
                <div className={s.cName}>{u.full_name}</div>
                <div className={s.cEmail}>{u.email}</div>
                <div className={s.cRole}><span className={`${s.badge} ${s[u.role]}`}>{ROLE_LABEL[u.role]}</span></div>
                <div className={s.cDate}>{vnDate(u.created_at)}</div>
                <div className={s.cLast}>{relTime(u.last_active_at)}</div>
                <div className={s.cAct}>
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
