import { Body, Controller, Get, HttpCode, Post, Query, Req, Res } from '@nestjs/common';
import type { Response } from 'express';
import { z } from 'zod';
import { config } from '../config';
import { ClientIp, CurrentUser, Public } from '../common/auth-context';
import type { AppRequest, AuthUser } from '../common/auth-context';
import { randomToken, safeEqual } from '../common/crypto';
import { AppError } from '../common/errors';
import { parse } from '../common/zod';
import { AuthService } from './auth.service';
import { passwordSchema } from './password.service';
import { ABSOLUTE_TTL_MS } from './session.service';

const prod = () => config().NODE_ENV === 'production';
export const RT_COOKIE = () => (prod() ? '__Secure-rt' : 'rt');
const CSRF_COOKIE = 'csrf';
const RT_PATH = '/api/v1/auth';

const email = z.string().trim().max(254).email('Email không đúng định dạng');
const captcha = z.string().max(4096).nullish();
const device = z.object({ fingerprint: z.string().min(8).max(128), name: z.string().min(1).max(100) });

const registerSchema = z
  .object({
    full_name: z.string().trim().min(1, 'Vui lòng nhập họ tên').max(100, 'Họ tên tối đa 100 ký tự'),
    email,
    password: passwordSchema,
    confirm_password: z.string(),
    accept_terms: z.literal(true, { message: 'Bạn cần đồng ý với điều khoản' }),
    captcha_token: captcha,
  })
  .refine((d) => d.password === d.confirm_password, { path: ['confirm_password'], message: 'Mật khẩu xác nhận không khớp' });

const resetSchema = z
  .object({ token: z.string().min(10).max(200), new_password: passwordSchema, confirm_password: z.string() })
  .refine((d) => d.new_password === d.confirm_password, { path: ['confirm_password'], message: 'Mật khẩu xác nhận không khớp' });

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  private setSessionCookies(res: Response, refreshToken: string) {
    const secure = prod();
    res.cookie(RT_COOKIE(), refreshToken, { httpOnly: true, secure, sameSite: 'strict', path: RT_PATH, maxAge: ABSOLUTE_TTL_MS });
    res.cookie(CSRF_COOKIE, randomToken(), { httpOnly: false, secure, sameSite: 'strict', path: '/', maxAge: ABSOLUTE_TTL_MS });
  }

  private clearSessionCookies(res: Response) {
    res.clearCookie(RT_COOKIE(), { path: RT_PATH });
    res.clearCookie(CSRF_COOKIE, { path: '/' });
  }

  /** Double-submit CSRF cho /auth/refresh và /auth/logout (docs/02 mục 11.5). */
  private checkCsrf(req: AppRequest) {
    const c = req.cookies?.[CSRF_COOKIE] as string | undefined;
    const h = req.headers['x-csrf-token'];
    if (!c || typeof h !== 'string' || !safeEqual(c, h)) throw new AppError(403, 'CSRF_FAILED', 'Yêu cầu không hợp lệ');
  }

  @Public() @Post('register') @HttpCode(202)
  register(@Body() body: unknown, @ClientIp() ip: string) {
    return this.auth.register(parse(registerSchema, body), ip);
  }

  @Public() @Post('register/change-email') @HttpCode(202)
  changeEmail(@Body() body: unknown, @ClientIp() ip: string) {
    const d = parse(z.object({ registration_ticket: z.string().min(10).max(200), new_email: email }), body);
    return this.auth.changeEmail(d.registration_ticket, d.new_email, ip);
  }

  @Public() @Post('verify-email/resend') @HttpCode(202)
  resend(@Body() body: unknown, @ClientIp() ip: string) {
    const d = parse(z.object({ registration_ticket: z.string().min(10).max(200).optional(), email: email.optional() }).refine((v) => v.registration_ticket || v.email), body);
    return this.auth.resendVerify(d, ip);
  }

  @Public() @Post('verify-email') @HttpCode(200)
  verify(@Body() body: unknown) {
    return this.auth.verifyEmail(parse(z.object({ token: z.string().min(10).max(200) }), body).token);
  }

  @Public() @Post('login') @HttpCode(200)
  async login(@Body() body: unknown, @ClientIp() ip: string, @Res({ passthrough: true }) res: Response) {
    const d = parse(z.object({ email, password: z.string().min(1, 'Vui lòng nhập mật khẩu').max(128), captcha_token: captcha, device }), body);
    const r = await this.auth.login(d, ip);
    this.setSessionCookies(res, r.refreshToken);
    return r.body;
  }

  @Public() @Post('refresh') @HttpCode(200)
  async refresh(@Req() req: AppRequest, @ClientIp() ip: string, @Res({ passthrough: true }) res: Response) {
    this.checkCsrf(req);
    const token = req.cookies?.[RT_COOKIE()] as string | undefined;
    if (!token) throw new AppError(401, 'SESSION_REVOKED', 'Phiên đăng nhập đã kết thúc');
    try {
      const r = await this.auth.refresh(token, ip);
      this.setSessionCookies(res, r.refreshToken);
      return { access_token: r.accessToken, expires_in: 900 };
    } catch (e) {
      this.clearSessionCookies(res);
      throw e;
    }
  }

  @Post('logout') @HttpCode(204)
  async logout(@Req() req: AppRequest, @CurrentUser() user: AuthUser, @Res({ passthrough: true }) res: Response) {
    this.checkCsrf(req);
    await this.auth.logout(user.sid);
    this.clearSessionCookies(res);
  }

  @Public() @Post('password/forgot') @HttpCode(202)
  forgot(@Body() body: unknown, @ClientIp() ip: string) {
    return this.auth.forgot(parse(z.object({ email, captcha_token: captcha }), body).email, ip);
  }

  @Public() @Get('password/reset/validate')
  validate(@Query('token') token: string) {
    return this.auth.validateReset(parse(z.string().min(10).max(200), token));
  }

  @Public() @Post('password/reset') @HttpCode(200)
  reset(@Body() body: unknown) {
    const d = parse(resetSchema, body);
    return this.auth.reset(d.token, d.new_password);
  }
}
