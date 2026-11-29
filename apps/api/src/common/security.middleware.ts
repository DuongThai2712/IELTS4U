import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { ulid } from 'ulid';
import { ipBucket } from './ip';
import { IpBlockService } from '../infra/ip-block.service';
import { RateLimitService } from '../infra/rate-limit.service';

/** Gắn request_id, chặn IP bị cấm, giới hạn toàn cục 300 request/phút/IP (docs/02 mục 11.4). */
@Injectable()
export class SecurityMiddleware implements NestMiddleware {
  constructor(
    private readonly blocks: IpBlockService,
    private readonly rl: RateLimitService,
  ) {}

  async use(req: Request & { id?: string }, res: Response, next: NextFunction) {
    req.id = ulid();
    res.setHeader('X-Request-Id', req.id);
    const ip = req.ip ?? '0.0.0.0';
    try {
      if (await this.blocks.isBlocked(ip)) {
        res.status(403).json({ error: { code: 'IP_BLOCKED', message: 'Truy cập bị từ chối', request_id: req.id } });
        return;
      }
      const { count, ttl } = await this.rl.hit(`g:${ipBucket(ip)}`, 60);
      if (count > 300) {
        res.setHeader('Retry-After', String(ttl));
        res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Bạn đã yêu cầu quá nhiều lần. Vui lòng thử lại sau!', details: { retry_after_seconds: ttl }, request_id: req.id } });
        return;
      }
    } catch (e) {
      next(e);
      return;
    }
    next();
  }
}
