import { Body, Controller, Get, Param, Post, Query, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { memoryStorage } from 'multer';
import { z } from 'zod';
import { CurrentUser, Public, ROLE_RANK } from '../common/auth-context';
import type { AuthUser } from '../common/auth-context';
import { AppError, Errors } from '../common/errors';
import { parse } from '../common/zod';
import { PrismaService } from '../infra/prisma.service';
import { RateLimitService } from '../infra/rate-limit.service';
import { StorageService } from '../infra/storage.service';
import { MB, PURPOSE_FROM_API } from './upload-rules';
import { UploadsService } from './uploads.service';

@Controller()
export class UploadsController {
  constructor(
    private readonly uploads: UploadsService,
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly rl: RateLimitService,
  ) {}

  /** POST /uploads (multipart: purpose, file) → 201 { upload_id, status, mime, size }. */
  @Post('uploads')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: 15 * MB, files: 1, fields: 5 } }))
  async create(@UploadedFile() file: Express.Multer.File | undefined, @Body() body: unknown, @CurrentUser() u: AuthUser) {
    const d = parse(z.object({ purpose: z.enum(Object.keys(PURPOSE_FROM_API) as [string, ...string[]]) }), body);
    if (!file) throw Errors.validation({ file: 'Vui lòng chọn tệp' });
    await this.rl.consume(`upload:${u.id}`, 120, 3600, 'Bạn tải tệp quá nhiều lần. Vui lòng thử lại sau.');
    const up = await this.uploads.create(u.id, PURPOSE_FROM_API[d.purpose], file.buffer, file.originalname);
    return { upload_id: up.id, status: up.status, mime: up.mime, size: up.size };
  }

  /** URL ký tạm thời 5 phút. Chủ tệp hoặc Moderator trở lên. */
  @Get('files/:id/url')
  async url(@Param('id') id: string, @CurrentUser() u: AuthUser) {
    const f = await this.prisma.upload.findUnique({ where: { id } });
    if (!f || (f.ownerId !== u.id && ROLE_RANK[u.role] < ROLE_RANK.MODERATOR)) throw Errors.notFound();
    return this.storage.signedUrl(f.storageKey, f.mime);
  }

  /** Phục vụ tệp theo URL ký (driver local). Không cần đăng nhập: chữ ký là quyền truy cập. */
  @Public()
  @Get('files/raw')
  async raw(@Query() q: unknown, @Res() res: Response) {
    const d = parse(z.object({ key: z.string().max(300), exp: z.coerce.number(), type: z.string().max(120), sig: z.string().max(100) }), q);
    if (!this.storage.verify(d.key, d.exp, d.type, d.sig)) throw new AppError(403, 'URL_EXPIRED', 'Liên kết đã hết hạn');
    const buf = await this.storage.get(d.key).catch(() => null);
    if (!buf) throw Errors.notFound();
    res.setHeader('Content-Type', d.type);
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.send(buf);
  }
}
