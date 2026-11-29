import { Module } from '@nestjs/common';
import { UploadsModule } from '../uploads/uploads.module';
import { AttemptsController } from './attempts.controller';
import { AttemptsService } from './attempts.service';
import { ExamsController } from './exams.controller';
import { ResultsService } from './results.service';

@Module({ imports: [UploadsModule], controllers: [ExamsController, AttemptsController], providers: [AttemptsService, ResultsService], exports: [AttemptsService] })
export class ExamsModule {}
