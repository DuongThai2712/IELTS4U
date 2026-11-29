import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
import { AppExceptionFilter } from './common/errors';
import { SecurityMiddleware } from './common/security.middleware';
import { InfraModule } from './infra/infra.module';
import { MeModule } from './me/me.module';

@Module({
  imports: [InfraModule, AuthModule, MeModule, AdminModule],
  providers: [{ provide: APP_FILTER, useClass: AppExceptionFilter }],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(SecurityMiddleware).forRoutes('*');
  }
}
