import { Injectable, Logger } from '@nestjs/common';
import { config } from '../config';

/** Kiểm tra Cloudflare Turnstile. Lỗi mạng → coi như không đạt (fail closed). */
@Injectable()
export class CaptchaService {
  private readonly log = new Logger('Captcha');

  async verify(token: string | null | undefined, ip: string): Promise<boolean> {
    if (!token) return false;
    try {
      const body = new URLSearchParams({ secret: config().TURNSTILE_SECRET, response: token, remoteip: ip });
      const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        body,
        signal: AbortSignal.timeout(5000),
      });
      const json = (await res.json()) as { success?: boolean };
      return json.success === true;
    } catch (e) {
      this.log.warn(`Không kiểm tra được CAPTCHA: ${(e as Error).message}`);
      return false;
    }
  }
}
