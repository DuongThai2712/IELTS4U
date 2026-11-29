import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { Queue, Worker } from 'bullmq';
import { config } from '../config';
import { AttemptsService } from '../exams/attempts.service';
import { AI_QUEUE, bullConnection, MAINT_QUEUE } from '../infra/queue.service';
import { UploadsService } from '../uploads/uploads.service';
import { AiJobsService } from './ai-jobs.service';

/** Worker job AI + việc định kỳ (tự nộp khi hết giờ mỗi 30 giây, dọn tệp không dùng mỗi giờ). */
@Injectable()
export class AiWorker implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(AiWorker.name);
  private workers: Worker[] = [];
  private maint?: Queue;

  constructor(
    private readonly jobs: AiJobsService,
    private readonly attempts: AttemptsService,
    private readonly uploads: UploadsService,
  ) {}

  async onModuleInit() {
    if (!config().RUN_WORKER) return;
    this.workers.push(
      new Worker(AI_QUEUE, async (j) => this.jobs.run(j.data.aiJobId as string, j.attemptsMade + 1, j.opts.attempts ?? 1), { connection: bullConnection(), concurrency: 4 }),
      new Worker(
        MAINT_QUEUE,
        async (j) => {
          if (j.name === 'sweep') await this.attempts.sweepExpired();
          if (j.name === 'cleanup') this.log.log(`Đã xóa ${await this.uploads.cleanup()} tệp không dùng`);
        },
        { connection: bullConnection(), concurrency: 1 },
      ),
    );
    this.maint = new Queue(MAINT_QUEUE, { connection: bullConnection() });
    await this.maint.upsertJobScheduler('sweep', { every: config().SWEEP_INTERVAL_MS }, { name: 'sweep' });
    await this.maint.upsertJobScheduler('cleanup', { every: 3_600_000 }, { name: 'cleanup' });
  }

  async onModuleDestroy() {
    await Promise.all(this.workers.map((w) => w.close()));
    await this.maint?.close();
  }
}
