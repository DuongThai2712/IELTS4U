// Kiểm thử đầu-cuối Module 7 (docs/02 mục 2, 3, 11). Chạy: pnpm test:e2e (cần Postgres + Redis).
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

for (const line of readFileSync(new URL('../.env.test', import.meta.url), 'utf8').split('\n')) {
  const m = line.match(/^([A-Z_0-9]+)=(.*)$/);
  if (m) process.env[m[1]] = m[2];
}
const require = createRequire(import.meta.url);
const { createApp } = require('../dist/main.js');
const { MailService } = require('../dist/infra/mail.service.js');
const { PrismaClient } = require('@prisma/client');
const Redis = require('ioredis');

let app, base, prisma, redis;
let ipSeq = 1;
const newIp = () => `10.0.${Math.floor(ipSeq / 250)}.${(ipSeq++ % 250) + 1}`;

async function call(method, path, { body, token, ip = '10.9.9.9', cookies, csrf } = {}) {
  const headers = { 'content-type': 'application/json', 'x-forwarded-for': ip };
  if (token) headers.authorization = `Bearer ${token}`;
  if (cookies) headers.cookie = cookies;
  if (csrf) headers['x-csrf-token'] = csrf;
  const res = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = text; }
  return { status: res.status, json, setCookie: res.headers.getSetCookie() };
}

const cookieJar = (setCookie) => {
  const jar = {};
  for (const c of setCookie) { const [kv] = c.split(';'); const [k, v] = kv.split('='); jar[k] = v; }
  return jar;
};
const jarHeader = (jar) => Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ');
const lastTokenFor = (email, path) => {
  const mail = [...MailService.outbox].reverse().find((m) => m.to === email && m.text.includes(path));
  return mail?.text.match(/token=([A-Za-z0-9_-]+)/)?.[1];
};
const PASS = 'GoodPass123';
const dev = (n) => ({ fingerprint: `fp-device-${n}`, name: `Device ${n}` });

async function registerVerified(email, name = 'Test User') {
  const ip = newIp();
  const r = await call('POST', '/auth/register', { ip, body: { full_name: name, email, password: PASS, confirm_password: PASS, accept_terms: true } });
  assert.equal(r.status, 202);
  const token = lastTokenFor(email, 'xac-thuc-email');
  assert.ok(token, 'có email xác thực');
  assert.equal((await call('POST', '/auth/verify-email', { body: { token } })).status, 200);
}
async function login(email, device = dev(1), ip = newIp(), password = PASS) {
  return call('POST', '/auth/login', { ip, body: { email, password, device } });
}

before(async () => {
  prisma = new PrismaClient();
  redis = new Redis(process.env.REDIS_URL);
  await redis.flushdb();
  await prisma.$executeRawUnsafe('TRUNCATE users, security_events, ip_blocks, system_settings, audit_logs CASCADE');
  app = await createApp();
  await app.listen(0);
  base = `http://127.0.0.1:${app.getHttpServer().address().port}/api/v1`;
});
after(async () => { await app.close(); await prisma.$disconnect(); redis.disconnect(); });

describe('Đăng ký & xác thực email', () => {
  test('lỗi từng ô theo SCR03', async () => {
    const r = await call('POST', '/auth/register', { ip: newIp(), body: { full_name: '', email: 'sai', password: 'abc', confirm_password: 'x', accept_terms: false } });
    assert.equal(r.status, 400);
    assert.equal(r.json.error.code, 'VALIDATION_FAILED');
    for (const f of ['full_name', 'email', 'password', 'accept_terms']) assert.ok(r.json.error.details.fields[f], f);
  });

  test('email đã tồn tại vẫn trả cùng response (chống dò email)', async () => {
    await registerVerified('dup@test.vn');
    const r = await call('POST', '/auth/register', { ip: newIp(), body: { full_name: 'X', email: 'dup@test.vn', password: PASS, confirm_password: PASS, accept_terms: true } });
    assert.equal(r.status, 202);
    assert.equal(r.json.masked_email, '**@test.vn');
    assert.ok(r.json.registration_ticket);
  });

  test('chưa xác thực: sai mật khẩu → 401, đúng mật khẩu → 403 EMAIL_NOT_VERIFIED', async () => {
    const ip = newIp();
    await call('POST', '/auth/register', { ip, body: { full_name: 'N', email: 'nv@test.vn', password: PASS, confirm_password: PASS, accept_terms: true } });
    assert.equal((await login('nv@test.vn', dev(1), newIp(), 'WrongPass1')).json.error.code, 'INVALID_CREDENTIALS');
    assert.equal((await login('nv@test.vn')).json.error.code, 'EMAIL_NOT_VERIFIED');
  });

  test('link xác thực chỉ dùng 1 lần', async () => {
    await call('POST', '/auth/register', { ip: newIp(), body: { full_name: 'O', email: 'once@test.vn', password: PASS, confirm_password: PASS, accept_terms: true } });
    const token = lastTokenFor('once@test.vn', 'xac-thuc-email');
    assert.equal((await call('POST', '/auth/verify-email', { body: { token } })).status, 200);
    const again = await call('POST', '/auth/verify-email', { body: { token } });
    assert.equal(again.status, 410);
  });

  test('đổi email bằng registration_ticket', async () => {
    const r = await call('POST', '/auth/register', { ip: newIp(), body: { full_name: 'C', email: 'old@test.vn', password: PASS, confirm_password: PASS, accept_terms: true } });
    const c = await call('POST', '/auth/register/change-email', { ip: newIp(), body: { registration_ticket: r.json.registration_ticket, new_email: 'new@test.vn' } });
    assert.equal(c.status, 202);
    assert.ok(lastTokenFor('new@test.vn', 'xac-thuc-email'));
  });
});

describe('Đăng nhập, phiên, tối đa 3 thiết bị', () => {
  test('thiết bị thứ 4 đá phiên cũ nhất; cùng thiết bị không chiếm thêm chỗ', async () => {
    await registerVerified('dev@test.vn');
    const a = await login('dev@test.vn', dev('A'));
    await new Promise((r) => setTimeout(r, 20));
    const b = await login('dev@test.vn', dev('B'));
    const b2 = await login('dev@test.vn', dev('B'));
    assert.equal(b2.json.replaced_session, null);
    await login('dev@test.vn', dev('C'));
    const d = await login('dev@test.vn', dev('D'));
    assert.equal(d.status, 200);
    assert.equal(d.json.replaced_session.device, 'Device A');
    const meA = await call('GET', '/me', { token: a.json.access_token });
    assert.equal(meA.status, 401);
    assert.equal(meA.json.error.code, 'SESSION_REVOKED');
    assert.equal((await call('GET', '/me', { token: b.json.access_token })).status, 401, 'phiên B cũ bị thay bởi B2');
    const list = await call('GET', '/me/sessions', { token: d.json.access_token });
    assert.equal(list.json.data.length, 3);
    assert.ok(list.json.data.every((s) => /^\d+\.xx\.xx\.xx$/.test(s.ip)), 'IP bị che');
  });

  test('khóa 15 phút sau 5 lần sai theo cặp (tài khoản, IP)', async () => {
    await registerVerified('lock@test.vn');
    const ip = newIp();
    for (let i = 0; i < 4; i++) assert.equal((await login('lock@test.vn', dev(1), ip, 'WrongPass1')).status, 401);
    const fifth = await login('lock@test.vn', dev(1), ip, 'WrongPass1');
    assert.equal(fifth.status, 423);
    assert.equal(fifth.json.error.details.retry_after_seconds, 900);
    assert.equal((await login('lock@test.vn', dev(1), ip)).status, 423, 'đúng mật khẩu vẫn bị khóa');
    assert.equal((await login('lock@test.vn', dev(1), newIp())).status, 200, 'IP khác không bị khóa');
  });

  test('refresh: cần CSRF, xoay vòng, dùng lại token cũ → thu hồi phiên', async () => {
    await registerVerified('rt@test.vn');
    const l = await login('rt@test.vn');
    const jar = cookieJar(l.setCookie);
    assert.ok(jar.rt && jar.csrf);
    assert.ok(l.setCookie.find((c) => c.startsWith('rt=')).includes('HttpOnly'));
    assert.equal((await call('POST', '/auth/refresh', { cookies: jarHeader(jar) })).status, 403, 'thiếu CSRF');
    const r1 = await call('POST', '/auth/refresh', { cookies: jarHeader(jar), csrf: jar.csrf });
    assert.equal(r1.status, 200);
    const jar2 = { ...jar, ...cookieJar(r1.setCookie) };
    assert.notEqual(jar2.rt, jar.rt);
    const reuse = await call('POST', '/auth/refresh', { cookies: jarHeader(jar), csrf: jar.csrf });
    assert.equal(reuse.json.error.code, 'SESSION_REVOKED');
    const after = await call('POST', '/auth/refresh', { cookies: jarHeader(jar2), csrf: jar2.csrf });
    assert.equal(after.status, 401, 'cả chuỗi phiên bị thu hồi');
    const ev = await prisma.securityEvent.count({ where: { type: 'REFRESH_REUSE' } });
    assert.ok(ev >= 1);
  });

  test('dùng lại refresh token thu hồi TOÀN BỘ phiên của tài khoản (SCR39)', async () => {
    await registerVerified('rt2@test.vn');
    const a = await login('rt2@test.vn', dev(1));
    const b = await login('rt2@test.vn', dev(2));
    const jar = cookieJar(a.setCookie);
    await call('POST', '/auth/refresh', { cookies: jarHeader(jar), csrf: jar.csrf });
    await call('POST', '/auth/refresh', { cookies: jarHeader(jar), csrf: jar.csrf });
    assert.equal((await call('GET', '/me', { token: b.json.access_token })).status, 401, 'phiên thiết bị khác cũng bị thu hồi');
  });

  test('đăng xuất thu hồi phiên hiện tại', async () => {
    await registerVerified('out@test.vn');
    const l = await login('out@test.vn');
    const jar = cookieJar(l.setCookie);
    assert.equal((await call('POST', '/auth/logout', { token: l.json.access_token, cookies: jarHeader(jar), csrf: jar.csrf })).status, 204);
    assert.equal((await call('GET', '/me', { token: l.json.access_token })).status, 401);
  });

  test('đăng xuất tất cả thiết bị khác (MD01) và một thiết bị (MD02, chống IDOR)', async () => {
    await registerVerified('md@test.vn');
    await registerVerified('other@test.vn');
    const a = await login('md@test.vn', dev('A'));
    const b = await login('md@test.vn', dev('B'));
    const o = await login('other@test.vn', dev('O'));
    const list = await call('GET', '/me/sessions', { token: o.json.access_token });
    const otherSid = list.json.data[0].id;
    assert.equal((await call('DELETE', `/me/sessions/${otherSid}`, { token: a.json.access_token })).status, 404, 'không xóa được phiên người khác');
    const r = await call('DELETE', '/me/sessions?scope=others', { token: a.json.access_token });
    assert.equal(r.json.revoked, 1);
    assert.equal((await call('GET', '/me', { token: b.json.access_token })).status, 401);
    assert.equal((await call('GET', '/me', { token: a.json.access_token })).status, 200);
  });
});

describe('Quên & đặt lại mật khẩu', () => {
  test('luôn 202, đặt lại thu hồi mọi phiên, link dùng 1 lần', async () => {
    assert.equal((await call('POST', '/auth/password/forgot', { ip: newIp(), body: { email: 'khongco@test.vn' } })).status, 202);
    await registerVerified('fp@test.vn');
    const l = await login('fp@test.vn');
    assert.equal((await call('POST', '/auth/password/forgot', { ip: newIp(), body: { email: 'fp@test.vn' } })).status, 202);
    const token = lastTokenFor('fp@test.vn', 'dat-lai-mat-khau');
    assert.equal((await call('GET', `/auth/password/reset/validate?token=${token}`)).status, 200);
    const r = await call('POST', '/auth/password/reset', { body: { token, new_password: 'NewPass456', confirm_password: 'NewPass456' } });
    assert.equal(r.status, 200);
    assert.equal((await call('GET', '/me', { token: l.json.access_token })).status, 401);
    assert.equal((await call('GET', `/auth/password/reset/validate?token=${token}`)).status, 410);
    assert.equal((await login('fp@test.vn', dev(1), newIp(), 'NewPass456')).status, 200);
  });

  test('giới hạn 3 lần/email/giờ', async () => {
    let last;
    for (let i = 0; i < 4; i++) last = await call('POST', '/auth/password/forgot', { ip: newIp(), body: { email: 'spam@test.vn' } });
    assert.equal(last.status, 429);
    assert.equal(last.json.error.message, 'Bạn đã yêu cầu quá nhiều lần. Vui lòng thử lại sau!');
  });
});

describe('Hồ sơ & mục tiêu', () => {
  test('cập nhật hồ sơ và mục tiêu', async () => {
    await registerVerified('pf@test.vn', 'Nguyễn Văn An');
    const l = await login('pf@test.vn');
    const t = l.json.access_token;
    assert.equal(l.json.user.onboarding_goal_set, false);
    const p = await call('PATCH', '/me', { token: t, body: { display_name: 'An', bio: 'x'.repeat(161) } });
    assert.equal(p.status, 400);
    assert.equal((await call('PATCH', '/me', { token: t, body: { display_name: 'An', bio: 'Xin chào' } })).json.display_name, 'An');
    const bad = await call('PUT', '/me/goals', { token: t, body: { target_band: '8.5', current_level: 'B1', priority_skills: [], daily_study_minutes: 30, reminder: { enabled: false } } });
    assert.equal(bad.status, 400);
    const g = await call('PUT', '/me/goals', { token: t, body: { target_band: '7.0', exam_date: '2099-03-15', current_level: 'B1', priority_skills: ['WRITING', 'SPEAKING'], daily_study_minutes: 30, reminder: { enabled: true, time: '20:00' } } });
    assert.equal(g.status, 200);
    assert.equal(g.json.reminder.time, '20:00');
  });
});

describe('Quản trị người dùng & phân quyền', () => {
  let admin, mod, user;
  before(async () => {
    for (const e of ['adm@test.vn', 'mod@test.vn', 'usr@test.vn']) await registerVerified(e);
    await prisma.user.update({ where: { email: 'adm@test.vn' }, data: { role: 'ADMIN' } });
    await prisma.user.update({ where: { email: 'mod@test.vn' }, data: { role: 'MODERATOR' } });
    admin = (await login('adm@test.vn')).json.access_token;
    mod = (await login('mod@test.vn')).json.access_token;
    user = await login('usr@test.vn');
  });

  test('USER không vào được khu quản trị', async () => {
    assert.equal((await call('GET', '/admin/users', { token: user.json.access_token })).status, 403);
  });

  test('Moderator chỉ đổi USER ↔ CONTRIBUTOR; đổi role làm token cũ TOKEN_STALE', async () => {
    const list = await call('GET', '/admin/users?q=usr@test.vn', { token: mod });
    assert.equal(list.status, 200);
    assert.ok(list.json.meta.counts_by_role.total >= 3);
    const id = list.json.data[0].id;
    assert.equal((await call('PATCH', `/admin/users/${id}/role`, { token: mod, body: { role: 'MODERATOR' } })).status, 403);
    const ok = await call('PATCH', `/admin/users/${id}/role`, { token: mod, body: { role: 'CONTRIBUTOR' } });
    assert.equal(ok.json.role, 'CONTRIBUTOR');
    const stale = await call('GET', '/me', { token: user.json.access_token });
    assert.equal(stale.json.error.code, 'TOKEN_STALE');
    const jar = cookieJar(user.setCookie);
    const r = await call('POST', '/auth/refresh', { cookies: jarHeader(jar), csrf: jar.csrf });
    assert.equal(r.status, 200);
    assert.equal((await call('GET', '/me', { token: r.json.access_token })).json.role, 'CONTRIBUTOR');
  });

  test('không tự đổi role, không hạ Admin cuối cùng', async () => {
    const me = await call('GET', '/me', { token: admin });
    assert.equal((await call('PATCH', `/admin/users/${me.json.id}/role`, { token: admin, body: { role: 'USER' } })).json.error.code, 'CANNOT_CHANGE_OWN_ROLE');
  });

  test('Admin khóa tài khoản → thu hồi mọi phiên; chặn IP; cài đặt bảo mật', async () => {
    await registerVerified('victim@test.vn');
    const v = await login('victim@test.vn');
    const id = (await call('GET', '/admin/users?q=victim@test.vn', { token: admin })).json.data[0].id;
    assert.equal((await call('POST', `/admin/users/${id}/lock`, { token: mod, body: { reason: 'spam' } })).status, 403, 'chỉ Admin');
    assert.equal((await call('POST', `/admin/users/${id}/lock`, { token: admin, body: { reason: 'spam' } })).status, 200);
    assert.equal((await call('GET', '/me', { token: v.json.access_token })).status, 401);
    assert.equal((await login('victim@test.vn')).json.error.code, 'ACCOUNT_LOCKED');

    assert.equal((await call('POST', '/admin/security/ip-blocks', { token: admin, body: { cidr: '10.0.0.0/8', reason: 'quá rộng' } })).status, 400);
    assert.equal((await call('POST', '/admin/security/ip-blocks', { token: admin, ip: '198.51.100.9', body: { cidr: '198.51.100.9', reason: 'tự chặn' } })).json.error.details.fields.cidr, 'Không thể chặn IP bạn đang dùng');
    const blockedIp = newIp();
    assert.equal((await call('POST', '/admin/security/ip-blocks', { token: admin, body: { cidr: blockedIp, reason: 'test' } })).status, 201);
    await new Promise((r) => setTimeout(r, 20));
    assert.equal((await call('GET', '/me', { token: admin, ip: blockedIp })).json?.error?.code, 'IP_BLOCKED');

    const s = await call('GET', '/admin/settings/security', { token: admin });
    assert.equal(s.json.max_sessions_per_user, 3);
    const bad = await call('PUT', '/admin/settings/security', { token: admin, body: { ...s.json, signup_per_ip: { window_minutes: 60, captcha_after: 5, block_after: 5 } } });
    assert.equal(bad.status, 400);
  });

  test('SCR39: chỉ số tổng quan, IP tạo nhiều tài khoản, sự kiện; hết hạn khi không hoạt động cấu hình được', async () => {
    assert.equal((await call('GET', '/admin/security/summary', { token: mod })).status, 403, 'chỉ Admin');
    const sum = await call('GET', '/admin/security/summary', { token: admin });
    assert.equal(sum.status, 200);
    for (const k of ['active_sessions', 'failed_logins_24h', 'locked_accounts', 'blocked_ips']) assert.equal(typeof sum.json[k], 'number');
    assert.ok(sum.json.locked_accounts >= 1 && sum.json.blocked_ips >= 1);

    const ips = await call('GET', '/admin/security/ip-signups', { token: admin });
    assert.equal(ips.status, 200);
    for (const r of ips.json.data) assert.ok(['BLOCKED', 'CAPTCHA', 'WATCH'].includes(r.status) && r.ip_masked);

    const ev = await call('GET', '/admin/security/events?page_size=50', { token: admin });
    const reuse = ev.json.data.find((e) => e.type === 'REFRESH_REUSE');
    assert.ok(reuse.user?.full_name, 'sự kiện kèm tên người dùng');
    assert.ok(!reuse.ip || reuse.ip.includes('x'), 'IP đã che');

    const s = (await call('GET', '/admin/settings/security', { token: admin })).json;
    assert.equal(s.session_idle_days, 30);
    const put = await call('PUT', '/admin/settings/security', { token: admin, body: { ...s, session_idle_days: 7 } });
    assert.equal(put.json.session_idle_days, 7);
    assert.equal((await call('PUT', '/admin/settings/security', { token: admin, body: { ...s, session_idle_days: 0 } })).status, 400);
    await call('PUT', '/admin/settings/security', { token: admin, body: { ...s, session_idle_days: 30 } });
  });

  test('chi tiết người dùng có số nội dung đã đóng góp; Admin tìm được theo IP đăng ký, Moderator thì không', async () => {
    const u = await prisma.user.findUnique({ where: { email: 'usr@test.vn' } });
    const d = await call('GET', `/admin/users/${u.id}`, { token: mod });
    assert.equal(d.json.contributions_count, 0);
    await prisma.user.update({ where: { id: u.id }, data: { signupIp: '203.0.113.77' } });
    assert.equal((await call('GET', '/admin/users?q=203.0.113.77', { token: admin })).json.data.length, 1);
    assert.equal((await call('GET', '/admin/users?q=203.0.113.77', { token: mod })).json.data.length, 0);
  });
});

describe('Chống tạo tài khoản hàng loạt từ 1 IP', () => {
  test('từ tài khoản thứ 4 trong 60 phút phải có CAPTCHA', async () => {
    const ip = '10.200.0.1';
    for (let i = 0; i < 3; i++) {
      const r = await call('POST', '/auth/register', { ip, body: { full_name: 'B', email: `bot${i}@test.vn`, password: PASS, confirm_password: PASS, accept_terms: true } });
      assert.equal(r.status, 202);
    }
    const r4 = await call('POST', '/auth/register', { ip, body: { full_name: 'B', email: 'bot3@test.vn', password: PASS, confirm_password: PASS, accept_terms: true } });
    assert.equal(r4.status, 428);
    assert.equal(r4.json.error.code, 'CAPTCHA_REQUIRED');
  });
});
