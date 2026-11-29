import { Module } from '@nestjs/common';
import { ExamsModule } from '../exams/exams.module';
import { UploadsModule } from '../uploads/uploads.module';
import { AiJobsService } from './ai-jobs.service';
import { AiWorker } from './ai.worker';
import { ChatController } from './chat.controller';
import { ClaudeService } from './claude.service';
import { SttService } from './stt.service';

@Module({ imports: [ExamsModule, UploadsModule], controllers: [ChatController], providers: [ClaudeService, SttService, AiJobsService, AiWorker] })
export class AiModule {}
