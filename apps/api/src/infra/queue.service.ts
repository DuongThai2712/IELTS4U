import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import { config } from '../config';

export const AI_QUEUE = 'ai';
export const MAINT_QUEUE = 'maintenance';

/** Kết nối BullMQ dùng chung (Redis). */
export function bullConnection() {
  const u = new URL(config().REDIS_URL);
  return { host: u.hostname, port: Number(u.port || 6379), password: u.password || undefined, db: Number(u.pathname.slice(1) || 0), maxRetriesPerRequest: null };
}

/** Hàng đợi job AI: thử lại 3 lần, chờ tăng dần (docs/02 mục 4.5). */
@Injectable()
export class QueueService implements OnModuleDestroy {
  readonly ai = new Queue(AI_QUEUE, { connection: bullConnection() });

  async enqueueAi(aiJobId: string, delayMs = 0) {
    await this.ai.add('run', { aiJobId }, { jobId: aiJobId, attempts: 3, backoff: { type: 'exponential', delay: 5000 }, delay: delayMs, removeOnComplete: 1000, removeOnFail: 1000 });
  }

  async onModuleDestroy() {
    await this.ai.close();
  }
}
