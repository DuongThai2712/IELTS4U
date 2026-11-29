import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminSecurityController } from './admin-security.controller';
import { AdminUsersController } from './admin-users.controller';

@Module({ imports: [AuthModule], controllers: [AdminUsersController, AdminSecurityController] })
export class AdminModule {}
