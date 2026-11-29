import { Global, Module } from '@nestjs/common';
import { CaptchaService } from './captcha.service';
import { GeoIpService } from './geoip.service';
import { IpBlockService } from './ip-block.service';
import { MailService } from './mail.service';
import { PrismaService } from './prisma.service';
import { RateLimitService } from './rate-limit.service';
import { RedisService } from './redis.service';
import { SecurityEventsService } from './security-events.service';
import { SettingsService } from './settings.service';

const providers = [PrismaService, RedisService, RateLimitService, SettingsService, MailService, CaptchaService, SecurityEventsService, IpBlockService, GeoIpService];

@Global()
@Module({ providers, exports: providers })
export class InfraModule {}
