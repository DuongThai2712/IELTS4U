import { Injectable } from '@nestjs/common';
import { Errors } from '../common/errors';
import { RedisService } from './redis.service';

/** Giới hạn tần suất cửa sổ cố định trên Redis (docs/02 mục 11.4). */
@Injectable()
export class RateLimitService {
  constructor(private readonly redis: RedisService) {}

  /** Tăng bộ đếm; trả về {count, ttl}. */
  async hit(key: string, windowSeconds: number): Promise<{ count: number; ttl: number }> {
    const k = `rl:${key}`;
    const res = await this.redis.multi().incr(k).expire(k, windowSeconds, 'NX').ttl(k).exec();
    const count = Number(res?.[0]?.[1] ?? 0);
    const ttl = Number(res?.[2]?.[1] ?? windowSeconds);
    return { count, ttl: ttl > 0 ? ttl : windowSeconds };
  }

  /** Ném 429 khi vượt giới hạn. */
  async consume(key: string, limit: number, windowSeconds: number, message?: string): Promise<void> {
    const { count, ttl } = await this.hit(key, windowSeconds);
    if (count > limit) throw Errors.rateLimited(ttl, message);
  }

  async peek(key: string): Promise<number> {
    return Number((await this.redis.get(`rl:${key}`)) ?? 0);
  }
}
