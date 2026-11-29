import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { PasswordService } from './password.service';
import { SessionCacheService } from './session-cache.service';
import { SessionService } from './session.service';
import { TokenService } from './token.service';

@Module({
  controllers: [AuthController],
  providers: [AuthService, PasswordService, SessionCacheService, SessionService, TokenService, { provide: APP_GUARD, useClass: AuthGuard }],
  exports: [SessionService, SessionCacheService, PasswordService, TokenService],
})
export class AuthModule {}
