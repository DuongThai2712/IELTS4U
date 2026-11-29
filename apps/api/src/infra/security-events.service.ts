import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { newId } from '../common/crypto';
import { PrismaService } from './prisma.service';

@Injectable()
export class SecurityEventsService {
  constructor(private readonly prisma: PrismaService) {}

  async record(type: string, data: { userId?: string; ip?: string; details?: Prisma.InputJsonValue }) {
    await this.prisma.securityEvent.create({
      data: { id: newId(), type, userId: data.userId, ip: data.ip, details: data.details },
    });
  }

  async audit(action: string, data: { actorId?: string; targetType?: string; targetId?: string; details?: Prisma.InputJsonValue; ip?: string }) {
    await this.prisma.auditLog.create({ data: { id: newId(), action, ...data } });
  }
}
