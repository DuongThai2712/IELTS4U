import { Injectable, Logger } from '@nestjs/common';
import argon2 from 'argon2';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { config } from '../config';

/** Quy tắc mật khẩu (docs/02 mục 3.1): ≥ 8 ký tự, có chữ hoa, chữ thường và số. */
export const passwordSchema = z
  .string()
  .min(8, 'Mật khẩu phải có ít nhất 8 ký tự')
  .max(128, 'Mật khẩu tối đa 128 ký tự')
  .regex(/[A-Z]/, 'Mật khẩu phải có chữ hoa, chữ thường và số')
  .regex(/[a-z]/, 'Mật khẩu phải có chữ hoa, chữ thường và số')
  .regex(/[0-9]/, 'Mật khẩu phải có chữ hoa, chữ thường và số');

const OPTS = { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 1 } as const;

@Injectable()
export class PasswordService {
  private readonly log = new Logger('Password');
  private readonly secret = Buffer.from(config().PASSWORD_PEPPER);
  private dummyHash?: Promise<string>;

  hash(password: string) {
    return argon2.hash(password, { ...OPTS, secret: this.secret });
  }

  async verify(hash: string | null, password: string): Promise<boolean> {
    // Không có tài khoản vẫn chạy argon2 để thời gian phản hồi như nhau (chống dò email).
    if (!hash) {
      this.dummyHash ??= this.hash('dummy-password-Aa1');
      await argon2.verify(await this.dummyHash, password, { secret: this.secret }).catch(() => false);
      return false;
    }
    try {
      return await argon2.verify(hash, password, { secret: this.secret });
    } catch {
      return false;
    }
  }

  /** Kiểm tra mật khẩu bị lộ qua HIBP k-anonymity: chỉ gửi 5 ký tự đầu của SHA-1. Lỗi mạng → cho qua. */
  async isPwned(password: string): Promise<boolean> {
    if (!config().PWNED_CHECK) return false;
    const sha1 = createHash('sha1').update(password).digest('hex').toUpperCase();
    try {
      const res = await fetch(`https://api.pwnedpasswords.com/range/${sha1.slice(0, 5)}`, {
        headers: { 'Add-Padding': 'true' },
        signal: AbortSignal.timeout(3000),
      });
      if (!res.ok) return false;
      const body = await res.text();
      return body.split('\n').some((l) => l.startsWith(sha1.slice(5)) && !l.trim().endsWith(':0'));
    } catch (e) {
      this.log.warn(`Không kiểm tra được mật khẩu lộ: ${(e as Error).message}`);
      return false;
    }
  }
}
