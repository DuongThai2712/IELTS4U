import { Injectable } from '@nestjs/common';
import { Prisma, User } from '@prisma/client';
import { config } from '../config';
import { newId, randomToken, randomUserCode, sha256 } from '../common/crypto';
import { AppError, Errors } from '../common/errors';
import { ipBucket, maskEmail } from '../common/ip';
import { CaptchaService } from '../infra/captcha.service';
import { IpBlockService } from '../infra/ip-block.service';
import { MailService } from '../infra/mail.service';
import { PrismaService } from '../infra/prisma.service';
import { RateLimitService } from '../infra/rate-limit.service';
import { RedisService } from '../infra/redis.service';
import { SecurityEventsService } from '../infra/security-events.service';
import { SettingsService } from '../infra/settings.service';
import * as Mail from './mail-templates';
import { PasswordService } from './password.service';
import { DeviceInfo, SessionService } from './session.service';
import { ACCESS_TTL_SECONDS, TokenService } from './token.service';

const VERIFY_TTL_MS = 24 * 3600 * 1000;
const RESET_TTL_MS = 30 * 60 * 1000;
const TICKET_TTL_S = 3600;
const RESEND_GAP_S = 60;
const IP_CAPTCHA_FAILS = 20;

export interface LoginResult {
  accessToken: string;
  refreshToken: string;
  body: Record<string, unknown>;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly rl: RateLimitService,
    private readonly settings: SettingsService,
    private readonly mail: MailService,
    private readonly captcha: CaptchaService,
    private readonly events: SecurityEventsService,
    private readonly ipBlocks: IpBlockService,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionService,
    private readonly tokens: TokenService,
  ) {}

  // ───────────── Đăng ký (docs/02 mục 3.1, 11.3) ─────────────

  async register(input: { full_name: string; email: string; password: string; captcha_token?: string | null }, ip: string) {
    const bucket = ipBucket(ip);
    await this.rl.consume(`reg:ip:${bucket}`, 5, 3600);
    const sec = (await this.settings.security()).signup_per_ip;

    // Đếm tài khoản tạo từ IP trong cửa sổ trượt.
    const zkey = `su:${bucket}`;
    const now = Date.now();
    await this.redis.zremrangebyscore(zkey, 0, now - sec.window_minutes * 60_000);
    const recent = await this.redis.zcard(zkey);
    if (recent >= sec.captcha_after && !(await this.captcha.verify(input.captcha_token, ip))) {
      throw new AppError(428, 'CAPTCHA_REQUIRED', 'Vui lòng xác minh bạn không phải robot');
    }

    if (await this.passwords.isPwned(input.password)) {
      throw Errors.validation({ password: 'Mật khẩu này đã từng bị lộ. Vui lòng chọn mật khẩu khác' });
    }

    const email = input.email.toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    const ticket = randomToken();

    if (existing) {
      // Không tiết lộ email đã tồn tại: cùng response, báo cho chủ email.
      const m = Mail.emailAlreadyUsed();
      void this.mail.send(email, m.subject, m.html, m.text);
      await this.redis.set(`ticket:${sha256(ticket)}`, 'none', 'EX', TICKET_TTL_S);
      return { registration_ticket: ticket, masked_email: maskEmail(email) };
    }

    const user = await this.createUser({ email, fullName: input.full_name, passwordHash: await this.passwords.hash(input.password), signupIp: ip });
    await this.redis.zadd(zkey, now, user.id);
    await this.redis.pexpire(zkey, sec.window_minutes * 60_000);

    if (recent + 1 >= sec.block_after) {
      const expiresAt = new Date(now + 24 * 3600 * 1000);
      await this.prisma.ipBlock.create({ data: { id: newId(), cidr: bucket.includes('::/64') ? bucket : bucket, reason: 'Tạo quá nhiều tài khoản từ 1 IP', expiresAt } });
      this.ipBlocks.invalidate();
      const ids = await this.redis.zrange(zkey, 0, -1);
      const first = await this.redis.zrange(zkey, 0, 0, 'WITHSCORES');
      const spanMinutes = first[1] ? Math.max(1, Math.round((now - Number(first[1])) / 60_000)) : sec.window_minutes;
      await this.prisma.user.updateMany({ where: { id: { in: ids } }, data: { flaggedSignupIp: true } });
      await this.events.record('SIGNUP_IP_THRESHOLD', { ip, details: { accounts: ids.length, window_minutes: sec.window_minutes, span_minutes: spanMinutes, auto_blocked: true } });
    }

    await this.redis.set(`ticket:${sha256(ticket)}`, user.id, 'EX', TICKET_TTL_S);
    await this.sendVerifyEmail(user);
    return { registration_ticket: ticket, masked_email: maskEmail(email) };
  }

  private async createUser(d: { email: string; fullName: string; passwordHash: string; signupIp: string }): Promise<User> {
    for (let i = 0; i < 5; i++) {
      try {
        return await this.prisma.user.create({ data: { id: newId(), userCode: randomUserCode(), ...d } });
      } catch (e) {
        // Trùng user_code (hiếm) → thử mã khác. Trùng email do đăng ký đồng thời → coi như đã tồn tại.
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
          const target = String((e.meta as { target?: unknown })?.target ?? '');
          if (target.includes('email')) throw new AppError(409, 'CONFLICT', 'Vui lòng thử lại');
          continue;
        }
        throw e;
      }
    }
    throw new Error('Không tạo được user_code');
  }

  private async ticketUser(ticket: string): Promise<User | null> {
    const id = await this.redis.get(`ticket:${sha256(ticket)}`);
    if (!id || id === 'none') return null;
    return this.prisma.user.findUnique({ where: { id } });
  }

  private async sendVerifyEmail(user: User) {
    const token = randomToken();
    await this.prisma.$transaction([
      this.prisma.emailToken.updateMany({ where: { userId: user.id, type: 'VERIFY_EMAIL', usedAt: null }, data: { usedAt: new Date() } }),
      this.prisma.emailToken.create({ data: { id: newId(), userId: user.id, type: 'VERIFY_EMAIL', tokenHash: sha256(token), expiresAt: new Date(Date.now() + VERIFY_TTL_MS) } }),
    ]);
    await this.redis.set(`resend:${user.id}`, '1', 'EX', RESEND_GAP_S);
    const m = Mail.verifyEmail(user.fullName, `${config().WEB_ORIGIN}/xac-thuc-email?token=${token}`);
    void this.mail.send(user.email, m.subject, m.html, m.text);
  }

  async changeEmail(ticket: string, newEmail: string, ip: string) {
    await this.rl.consume(`chg:ip:${ipBucket(ip)}`, 10, 3600);
    const user = await this.ticketUser(ticket);
    const email = newEmail.toLowerCase();
    if (!user || user.status !== 'PENDING_VERIFICATION') return { masked_email: maskEmail(email) };
    const taken = await this.prisma.user.findUnique({ where: { email } });
    if (taken) {
      const m = Mail.emailAlreadyUsed();
      void this.mail.send(email, m.subject, m.html, m.text);
      return { masked_email: maskEmail(email) };
    }
    const updated = await this.prisma.user.update({ where: { id: user.id }, data: { email } });
    await this.sendVerifyEmail(updated);
    return { masked_email: maskEmail(email) };
  }

  async resendVerify(input: { registration_ticket?: string; email?: string }, ip: string) {
    await this.rl.consume(`resend:ip:${ipBucket(ip)}`, 10, 3600);
    let user: User | null = null;
    if (input.registration_ticket) user = await this.ticketUser(input.registration_ticket);
    else if (input.email) {
      const email = input.email.toLowerCase();
      await this.rl.consume(`resend:em:${sha256(email)}`, 3, 3600);
      user = await this.prisma.user.findUnique({ where: { email } });
    }
    if (user && user.status === 'PENDING_VERIFICATION') {
      const ttl = await this.redis.ttl(`resend:${user.id}`);
      if (ttl > 0) return { retry_after_seconds: ttl };
      await this.rl.consume(`resend:em:${sha256(user.email)}:sent`, 3, 3600);
      await this.sendVerifyEmail(user);
    }
    return { retry_after_seconds: RESEND_GAP_S };
  }

  async verifyEmail(token: string) {
    const row = await this.prisma.emailToken.findUnique({ where: { tokenHash: sha256(token) } });
    if (!row || row.type !== 'VERIFY_EMAIL' || row.usedAt || row.expiresAt < new Date()) {
      throw new AppError(410, 'TOKEN_INVALID_OR_EXPIRED', 'Liên kết đã hết hạn hoặc không hợp lệ');
    }
    await this.prisma.$transaction([
      this.prisma.emailToken.update({ where: { id: row.id }, data: { usedAt: new Date() } }),
      this.prisma.user.updateMany({ where: { id: row.userId, status: 'PENDING_VERIFICATION' }, data: { status: 'ACTIVE', emailVerifiedAt: new Date() } }),
    ]);
    return { verified: true };
  }

  // ───────────── Đăng nhập (docs/02 mục 3.2, 11.2) ─────────────

  async login(input: { email: string; password: string; captcha_token?: string | null; device: DeviceInfo }, ip: string): Promise<LoginResult> {
    const bucket = ipBucket(ip);
    await this.rl.consume(`login:ip:${bucket}`, 10, 60);
    const sec = await this.settings.security();
    const email = input.email.toLowerCase();
    const lockKey = `lock:${sha256(email)}:${bucket}`;

    const lockTtl = await this.redis.ttl(lockKey);
    if (lockTtl > 0) throw this.lockedError(lockTtl);

    const ipFails = await this.rl.peek(`ipfail:${bucket}`);
    if (ipFails > IP_CAPTCHA_FAILS && !(await this.captcha.verify(input.captcha_token, ip))) {
      throw new AppError(428, 'CAPTCHA_REQUIRED', 'Vui lòng xác minh bạn không phải robot');
    }

    const user = await this.prisma.user.findUnique({ where: { email } });
    const ok = await this.passwords.verify(user?.passwordHash ?? null, input.password);

    if (!user || !ok) {
      await this.rl.hit(`ipfail:${bucket}`, 3600);
      const { count } = await this.rl.hit(`lf:${sha256(email)}:${bucket}`, sec.login_lock_minutes * 60);
      if (user) await this.prisma.loginHistory.create({ data: { id: newId(), userId: user.id, deviceName: input.device.name, ip, success: false } });
      if (count >= sec.login_max_failures) {
        await this.redis.set(lockKey, '1', 'EX', sec.login_lock_minutes * 60);
        await this.redis.del(`rl:lf:${sha256(email)}:${bucket}`);
        await this.events.record('LOGIN_LOCKED', { userId: user?.id, ip, details: { failures: count, minutes: sec.login_lock_minutes, email } });
        throw this.lockedError(sec.login_lock_minutes * 60);
      }
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Email hoặc mật khẩu không chính xác');
    }

    // Chỉ khi mật khẩu đúng mới báo trạng thái tài khoản (chống dò email, C06).
    if (user.status === 'PENDING_VERIFICATION') throw new AppError(403, 'EMAIL_NOT_VERIFIED', 'Email chưa được xác thực');
    if (user.status === 'LOCKED') {
      if (!user.lockedUntil || user.lockedUntil > new Date()) {
        const retry = user.lockedUntil ? Math.ceil((user.lockedUntil.getTime() - Date.now()) / 1000) : undefined;
        throw new AppError(423, 'ACCOUNT_LOCKED', 'Tài khoản đã bị khóa', retry ? { retry_after_seconds: retry } : undefined);
      }
      await this.prisma.user.update({ where: { id: user.id }, data: { status: 'ACTIVE', lockedUntil: null, lockReason: null } });
    }

    await this.redis.del(`rl:lf:${sha256(email)}:${bucket}`);
    const { session, refreshToken, replaced } = await this.sessions.create(user.id, input.device, ip);
    await this.prisma.loginHistory.create({ data: { id: newId(), userId: user.id, sessionId: session.id, deviceName: input.device.name, ip, success: true } });
    await this.prisma.user.update({ where: { id: user.id }, data: { lastActiveAt: new Date() } });

    const accessToken = await this.tokens.sign({ sub: user.id, sid: session.id, role: user.role, ver: user.tokenVersion });
    const goal = await this.prisma.learningGoal.findUnique({ where: { userId: user.id }, select: { userId: true } });
    return {
      accessToken,
      refreshToken,
      body: {
        access_token: accessToken,
        expires_in: ACCESS_TTL_SECONDS,
        user: { id: user.id, full_name: user.fullName, role: user.role, avatar_url: user.avatarKey, onboarding_goal_set: !!goal },
        replaced_session: replaced ? { device: replaced.deviceName, last_active_at: replaced.lastActiveAt.toISOString() } : null,
      },
    };
  }

  private lockedError(seconds: number) {
    return new AppError(423, 'ACCOUNT_LOCKED', 'Bạn đã nhập sai quá 5 lần. Vui lòng thử lại sau!', { retry_after_seconds: seconds }, { 'Retry-After': String(seconds) });
  }

  /** Xoay vòng refresh token. Token đã dùng bị dùng lại → thu hồi phiên (dấu hiệu bị đánh cắp). */
  async refresh(token: string, ip: string): Promise<{ accessToken: string; refreshToken: string }> {
    const revoked = () => new AppError(401, 'SESSION_REVOKED', 'Phiên đăng nhập đã kết thúc');
    const row = await this.prisma.refreshToken.findUnique({ where: { tokenHash: sha256(token) }, include: { session: { include: { user: true } } } });
    if (!row) throw revoked();
    const s = row.session;
    if (row.usedAt) {
      // SCR39: "Dùng lại refresh token — đã thu hồi toàn bộ phiên".
      await this.sessions.revokeAllForUser(s.userId, 'TOKEN_REUSE');
      await this.events.record('REFRESH_REUSE', { userId: s.userId, ip, details: { session: s.id, device: s.deviceName } });
      throw revoked();
    }
    const now = Date.now();
    if (s.revokedAt || row.expiresAt.getTime() < now || s.absoluteExpiresAt.getTime() < now || s.lastActiveAt.getTime() + (await this.sessions.idleMs()) < now || s.user.status === 'LOCKED') {
      throw revoked();
    }
    // Đánh dấu đã dùng một cách nguyên tử để hai request song song không cùng xoay được.
    const marked = await this.prisma.refreshToken.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
    if (marked.count === 0) throw revoked();
    await this.prisma.session.update({ where: { id: s.id }, data: { lastActiveAt: new Date() } });
    const refreshToken = await this.sessions.issueRefresh(s.id);
    const accessToken = await this.tokens.sign({ sub: s.userId, sid: s.id, role: s.user.role, ver: s.user.tokenVersion });
    return { accessToken, refreshToken };
  }

  async logout(sid: string) {
    await this.sessions.revoke([sid], 'LOGOUT');
  }

  // ───────────── Quên / đặt lại mật khẩu (docs/02 mục 3.3) ─────────────

  async forgot(emailRaw: string, ip: string) {
    const email = emailRaw.toLowerCase();
    await this.rl.consume(`forgot:ip:${ipBucket(ip)}`, 10, 3600);
    await this.rl.consume(`forgot:em:${sha256(email)}`, 3, 3600);
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (user && user.status !== 'PENDING_VERIFICATION') {
      const token = randomToken();
      await this.prisma.$transaction([
        this.prisma.emailToken.updateMany({ where: { userId: user.id, type: 'RESET_PASSWORD', usedAt: null }, data: { usedAt: new Date() } }),
        this.prisma.emailToken.create({ data: { id: newId(), userId: user.id, type: 'RESET_PASSWORD', tokenHash: sha256(token), expiresAt: new Date(Date.now() + RESET_TTL_MS) } }),
      ]);
      const m = Mail.resetPassword(user.fullName, `${config().WEB_ORIGIN}/dat-lai-mat-khau?token=${token}`);
      void this.mail.send(user.email, m.subject, m.html, m.text);
    }
    return { accepted: true };
  }

  private async resetRow(token: string) {
    const row = await this.prisma.emailToken.findUnique({ where: { tokenHash: sha256(token) } });
    if (!row || row.type !== 'RESET_PASSWORD' || row.usedAt || row.expiresAt < new Date()) {
      throw new AppError(410, 'TOKEN_INVALID_OR_EXPIRED', 'Liên kết đã hết hạn hoặc đã được sử dụng');
    }
    return row;
  }

  async validateReset(token: string) {
    await this.resetRow(token);
    return { valid: true };
  }

  async reset(token: string, newPassword: string) {
    const row = await this.resetRow(token);
    if (await this.passwords.isPwned(newPassword)) {
      throw Errors.validation({ new_password: 'Mật khẩu này đã từng bị lộ. Vui lòng chọn mật khẩu khác' });
    }
    const hash = await this.passwords.hash(newPassword);
    const used = await this.prisma.emailToken.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
    if (used.count === 0) throw new AppError(410, 'TOKEN_INVALID_OR_EXPIRED', 'Liên kết đã hết hạn hoặc đã được sử dụng');
    const user = await this.prisma.user.update({ where: { id: row.userId }, data: { passwordHash: hash, tokenVersion: { increment: 1 } } });
    await this.sessions.revokeAllForUser(user.id, 'PASSWORD_CHANGED');
    const m = Mail.passwordChanged();
    void this.mail.send(user.email, m.subject, m.html, m.text);
    return { reset: true };
  }
}
