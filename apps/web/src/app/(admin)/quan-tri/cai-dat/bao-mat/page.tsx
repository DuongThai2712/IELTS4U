'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/Button';
import { RequireAuth } from '@/components/RequireAuth';
import { StateInner } from '@/components/state/StateScreen';
import { api, ApiError } from '@/lib/api';
import { BlockedIpsDialog } from '@/components/admin/BlockedIpsDialog';
import { BlockIpDialog } from './BlockIpDialog';
import s from './page.module.css';

interface Settings { max_sessions_per_user: number; session_idle_days: number; login_max_failures: number; login_lock_minutes: number; signup_per_ip: { window_minutes: number; captcha_after: number; block_after: number } }
interface Summary { active_sessions: number; failed_logins_24h: number; locked_accounts: number; blocked_ips: number }
interface IpRow { ip: string; ip_masked: string; account_count: number; first_at: string; last_at: string; status: 'BLOCKED' | 'CAPTCHA' | 'WATCH'; block_id: string | null }
interface Ev { id: string; type: string; user: { full_name: string; email: string } | null; ip: string | null; details: Record<string, unknown> | null; created_at: string }

const DEFAULTS: Settings = { max_sessions_per_user: 3, session_idle_days: 30, login_max_failures: 5, login_lock_minutes: 15, signup_per_ip: { window_minutes: 60, captcha_after: 3, block_after: 10 } };
const STATUS = { BLOCKED: ['Đã chặn', s.red], CAPTCHA: ['Bắt CAPTCHA', s.amber], WATCH: ['Theo dõi', s.grey] } as const;

const tz = { timeZone: 'Asia/Ho_Chi_Minh' } as const;
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString('vi-VN', { ...tz, hour: '2-digit', minute: '2-digit', hour12: false });
const dayKey = (d: Date) => d.toLocaleDateString('en-CA', tz);
/** "10:21 hôm nay" / "Hôm qua 22:40" / "dd/mm hh:mm" như Figma. */
function lastAt(iso: string) {
  const d = new Date(iso);
  const today = dayKey(new Date());
  const yest = dayKey(new Date(Date.now() - 86400e3));
  if (dayKey(d) === today) return `${hhmm(iso)} hôm nay`;
  if (dayKey(d) === yest) return `Hôm qua ${hhmm(iso)}`;
  return `${d.toLocaleDateString('vi-VN', { ...tz, day: '2-digit', month: '2-digit' })} ${hhmm(iso)}`;
}
const minutesBetween = (a: string, b: string) => `${Math.max(1, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000))} phút`;

/** Sự kiện → chip + tiêu đề + dòng phụ theo đúng mẫu chữ của SCR39. Chỉ hiện các loại sự kiện Figma đã có mẫu. */
function describe(e: Ev): { chip: readonly [string, string]; title: string; sub: string } | null {
  const d = e.details ?? {};
  const ip = e.ip ? `IP ${e.ip}` : '';
  const join = (...p: (string | undefined | null)[]) => p.filter(Boolean).join(' · ');
  switch (e.type) {
    case 'REFRESH_REUSE':
      return { chip: ['Nghiêm trọng', s.red], title: 'Dùng lại refresh token — đã thu hồi toàn bộ phiên', sub: join(e.user?.full_name, d.device as string, ip) };
    case 'LOGIN_LOCKED':
      return { chip: ['Cảnh báo', s.amber], title: `Khóa đăng nhập ${d.minutes ?? ''} phút (${d.failures ?? ''} lần sai)`, sub: join((d.email as string) ?? e.user?.email, ip) };
    case 'SIGNUP_IP_THRESHOLD':
      return { chip: ['Nghiêm trọng', s.red], title: `Chặn IP tự động: ${d.accounts ?? ''} tài khoản / ${d.span_minutes ?? d.window_minutes ?? ''} phút`, sub: ip };
    case 'SESSION_REPLACED':
      return { chip: ['Thông tin', s.grey], title: 'Đăng nhập mới đã thay phiên cũ', sub: join(e.user?.full_name, d.new_device ? `${d.device as string} → ${d.new_device as string}` : (d.device as string)) };
    default:
      return null;
  }
}

function SecurityPage() {
  const [cfg, setCfg] = useState<Settings | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState('');
  const [sum, setSum] = useState<Summary | null>(null);
  const [ips, setIps] = useState<IpRow[] | null>(null);
  const [events, setEvents] = useState<Ev[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busyIp, setBusyIp] = useState('');
  const [manual, setManual] = useState(false);
  const [blockedList, setBlockedList] = useState(false);

  const toForm = (c: Settings) => ({ max_sessions_per_user: String(c.max_sessions_per_user), session_idle_days: String(c.session_idle_days), login_max_failures: String(c.login_max_failures), login_lock_minutes: String(c.login_lock_minutes), window_minutes: String(c.signup_per_ip.window_minutes), captcha_after: String(c.signup_per_ip.captcha_after), block_after: String(c.signup_per_ip.block_after) });

  const loadLive = useCallback(async () => {
    const [a, b, c] = await Promise.all([
      api<Summary>('/admin/security/summary'),
      api<{ data: IpRow[] }>('/admin/security/ip-signups?window=24h'),
      api<{ data: Ev[] }>('/admin/security/events?page_size=50'),
    ]);
    setSum(a);
    setIps(b.data);
    setEvents(c.data);
  }, []);

  useEffect(() => {
    Promise.all([api<Settings>('/admin/settings/security').then((c) => (setCfg(c), setForm(toForm(c)))), loadLive()]).catch(() => setFailed(true));
  }, [loadLive]);

  if (failed) return <StateInner kind="error" />;
  if (!cfg || !sum || !ips || !events) return <StateInner kind="loading" />;

  async function save() {
    const n = (k: string) => Number(form[k]);
    const body: Settings = { max_sessions_per_user: n('max_sessions_per_user'), session_idle_days: n('session_idle_days'), login_max_failures: n('login_max_failures'), login_lock_minutes: n('login_lock_minutes'), signup_per_ip: { window_minutes: n('window_minutes'), captcha_after: n('captcha_after'), block_after: n('block_after') } };
    setSaving(true);
    setErrs({});
    setSaveErr('');
    try {
      const c = await api<Settings>('/admin/settings/security', { method: 'PUT', body });
      setCfg(c);
      setForm(toForm(c));
    } catch (e) {
      const f = e instanceof ApiError ? e.body.details?.fields : undefined;
      if (f) setErrs(Object.fromEntries(Object.entries(f).map(([k, v]) => [k.replace('signup_per_ip.', ''), v])));
      else setSaveErr(e instanceof ApiError ? e.message : 'Không thể lưu cấu hình. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  }

  async function block(row: IpRow) {
    setBusyIp(row.ip);
    try {
      // Chặn từ bảng: 24 giờ, như chặn tự động (chủ dự án duyệt vòng 19).
      await api('/admin/security/ip-blocks', { method: 'POST', body: { cidr: row.ip, reason: 'Chặn từ bảng IP tạo nhiều tài khoản (SCR39)', expires_at: new Date(Date.now() + 86400e3).toISOString() } });
      await loadLive();
    } finally {
      setBusyIp('');
    }
  }
  async function unblock(row: IpRow) {
    if (!row.block_id) return;
    setBusyIp(row.ip);
    try {
      await api(`/admin/security/ip-blocks/${row.block_id}`, { method: 'DELETE' });
      await loadLive();
    } finally {
      setBusyIp('');
    }
  }

  const field = (key: string, label: string, unit: string, hint?: string) => (
    <div className={s.set}>
      <div className={s.line}>
        <label htmlFor={key}>{label}</label>
        <input id={key} inputMode="numeric" value={form[key] ?? ''} onChange={(e) => setForm({ ...form, [key]: e.target.value.replace(/\D/g, '').slice(0, 4) })} aria-invalid={!!errs[key]} />
        <span className={s.unit}>{unit}</span>
      </div>
      {hint && <p className={s.hint}>{hint}</p>}
      {errs[key] && <p className={s.fieldErr} role="alert">{errs[key]}</p>}
    </div>
  );
  const shown = events.map((e) => ({ e, d: describe(e) })).filter((x) => x.d).slice(0, 4);

  return (
    <div className={s.body}>
      <div>
        <div className={s.crumb}>Cài đặt / Bảo mật hệ thống</div>
        <div className={s.head}>
          <div>
            <h1 className={s.title}>Bảo mật hệ thống</h1>
            <p className={s.desc}>Giới hạn thiết bị, khóa đăng nhập, phát hiện nhiều tài khoản tạo từ 1 IP và sự kiện bảo mật. Mọi thay đổi được ghi vào Nhật ký hoạt động.</p>
          </div>
          <Link href="/quan-tri/bao-cao/nhat-ky" className={s.log}>Xem nhật ký</Link>
        </div>
      </div>

      <div className={s.kpis}>
        <div className={`${s.kpi} ${s.kpiMain}`}><span>Phiên hoạt động</span><strong>{sum.active_sessions}</strong></div>
        <div className={s.kpi}><span>Đăng nhập lỗi (24h)</span><strong>{sum.failed_logins_24h}</strong></div>
        <div className={s.kpi}><span>Tài khoản bị khóa</span><strong>{sum.locked_accounts}</strong></div>
        <button type="button" className={`${s.kpi} ${s.kpiBtn}`} onClick={() => setBlockedList(true)} aria-label={`IP bị chặn: ${sum.blocked_ips}. Xem danh sách`}><span>IP bị chặn</span><strong>{sum.blocked_ips}</strong></button>
      </div>

      <div className={s.row}>
        <section className={`${s.card} ${s.cfg}`}>
          <h2 className={s.h}>Cấu hình bảo mật</h2>
          <p className={s.sec}>PHIÊN ĐĂNG NHẬP</p>
          {field('max_sessions_per_user', 'Số thiết bị tối đa / tài khoản', 'thiết bị', `Đăng nhập trên thiết bị thứ ${(Number(form.max_sessions_per_user) || cfg.max_sessions_per_user) + 1} sẽ tự đăng xuất phiên cũ nhất (không gửi email).`)}
          {field('session_idle_days', 'Hết hạn khi không hoạt động', 'ngày')}
          <div className={s.rule} />
          <p className={s.sec}>ĐĂNG NHẬP SAI</p>
          {field('login_max_failures', 'Khóa sau số lần sai liên tiếp', 'lần', 'Tính theo cặp (tài khoản, IP).')}
          {field('login_lock_minutes', 'Thời gian khóa', 'phút')}
          <div className={s.rule} />
          <p className={s.sec}>TẠO TÀI KHOẢN TỪ 1 IP</p>
          {field('window_minutes', 'Cửa sổ thời gian', 'phút')}
          {field('captcha_after', 'Bắt CAPTCHA khi đạt', 'tài khoản')}
          {field('block_after', 'Chặn IP 24 giờ khi đạt', 'tài khoản')}
          {saveErr && <p className={s.saveErr} role="alert">{saveErr}</p>}
          <div className={s.btns}>
            <Button variant="Ghost" size="S" width={156} onClick={() => setForm(toForm(DEFAULTS))} disabled={saving}>Khôi phục mặc định</Button>
            <Button size="S" width={156} onClick={save} loading={saving}>Lưu cấu hình</Button>
          </div>
        </section>

        <div className={s.right}>
          <section className={s.card}>
            <div className={s.tHead}>
              <h2 className={s.h}>IP tạo nhiều tài khoản bất thường ({ips.length})</h2>
              <Button variant="Secondary" size="S" width={156} onClick={() => setManual(true)}>+ Chặn IP thủ công</Button>
            </div>
            <div className={s.th}>
              <div className={s.cIp}>Địa chỉ IP</div>
              <div className={s.cN}>Tài khoản tạo</div>
              <div className={s.cSpan}>Trong khoảng</div>
              <div className={s.cLast}>Lần gần nhất</div>
              <div className={s.cSt}>Trạng thái</div>
              <div className={s.cAct}>{'​'}</div>
            </div>
            {ips.map((r) => (
              <div key={r.ip}>
                <div className={s.tr}>
                  <div className={s.cIp}>{r.ip_masked}</div>
                  <div className={s.cN}>{r.account_count}</div>
                  <div className={s.cSpan}>{minutesBetween(r.first_at, r.last_at)}</div>
                  <div className={s.cLast}>{lastAt(r.last_at)}</div>
                  <div className={s.cSt}><span className={`${s.chip} ${STATUS[r.status][1]}`}>{STATUS[r.status][0]}</span></div>
                  <div className={s.cAct}>
                    <Link href={`/quan-tri/nguoi-dung?q=${encodeURIComponent(r.ip)}`} className={`${s.act} ${s.see}`}>Xem tài khoản</Link>
                    {r.status === 'BLOCKED' ? (
                      <button type="button" className={`${s.act} ${s.unblock}`} onClick={() => unblock(r)} disabled={busyIp === r.ip}>Bỏ chặn</button>
                    ) : (
                      <button type="button" className={`${s.act} ${s.block}`} onClick={() => block(r)} disabled={busyIp === r.ip}>Chặn IP</button>
                    )}
                  </div>
                </div>
                <div className={s.sep} />
              </div>
            ))}
          </section>

          <section className={s.card}>
            <h2 className={s.h}>Sự kiện bảo mật gần đây</h2>
            {shown.map(({ e, d }) => (
              <div key={e.id} className={s.ev}>
                <span className={`${s.chip} ${d!.chip[1]}`}>{d!.chip[0]}</span>
                <div className={s.evText}>
                  <strong>{d!.title}</strong>
                  <span>{d!.sub}</span>
                </div>
                <span className={s.evTime}>{hhmm(e.created_at)}</span>
              </div>
            ))}
            <Link href="/quan-tri/bao-cao/nhat-ky" className={s.all}>Xem tất cả sự kiện →</Link>
          </section>
        </div>
      </div>
      <BlockIpDialog open={manual} onClose={() => setManual(false)} onDone={() => void loadLive()} />
      <BlockedIpsDialog open={blockedList} onClose={() => setBlockedList(false)} onChanged={() => void loadLive()} />
    </div>
  );
}

/** SCR39 chỉ dành cho Admin (API cũng yêu cầu ADMIN). */
export default function Page() {
  return (
    <RequireAuth minRole="ADMIN">
      <SecurityPage />
    </RequireAuth>
  );
}
