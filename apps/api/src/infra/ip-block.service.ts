import { Injectable } from '@nestjs/common';
import { ipInCidr } from '../common/ip';
import { PrismaService } from './prisma.service';

@Injectable()
export class IpBlockService {
  private cache?: { at: number; list: { cidr: string; expiresAt: Date | null }[] };
  constructor(private readonly prisma: PrismaService) {}

  invalidate() {
    this.cache = undefined;
  }

  async isBlocked(ip: string): Promise<boolean> {
    if (!this.cache || Date.now() - this.cache.at > 15_000) {
      const list = await this.prisma.ipBlock.findMany({ select: { cidr: true, expiresAt: true } });
      this.cache = { at: Date.now(), list };
    }
    const now = Date.now();
    return this.cache.list.some((b) => (!b.expiresAt || b.expiresAt.getTime() > now) && ipInCidr(ip, b.cidr));
  }
}
