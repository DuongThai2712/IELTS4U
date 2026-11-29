import { Injectable, Logger } from '@nestjs/common';
import type { Upload, UploadPurpose } from '@prisma/client';
import sharp from 'sharp';
import { AppError, Errors } from '../common/errors';
import { newId, sha256 } from '../common/crypto';
import { PrismaService } from '../infra/prisma.service';
import { StorageService } from '../infra/storage.service';
import { EXT, RULES } from './upload-rules';

@Injectable()
export class UploadsService {
  private readonly log = new Logger(UploadsService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  /** Kiểm tra magic bytes (không tin đuôi tệp / Content-Type), kích thước; ảnh được giải mã rồi mã hóa lại để xóa EXIF và payload ẩn. */
  async create(ownerId: string, purpose: UploadPurpose, buf: Buffer, originalName?: string): Promise<Upload> {
    const rule = RULES[purpose];
    if (!buf.length) throw Errors.validation({ file: 'Tệp rỗng' });
    if (buf.length > rule.maxBytes) throw new AppError(413, 'FILE_TOO_LARGE', `Tệp quá lớn (${rule.label})`);
    const { fileTypeFromBuffer } = await import('file-type');
    const ft = await fileTypeFromBuffer(buf);
    const mime = ft ? rule.accept[ft.mime] : undefined;
    if (!mime) throw new AppError(415, 'UNSUPPORTED_FILE_TYPE', `Định dạng tệp không được hỗ trợ (${rule.label})`);

    let body = buf;
    if (mime.startsWith('image/')) {
      try {
        const img = sharp(buf, { limitInputPixels: 40_000_000 }).rotate();
        body = mime === 'image/png' ? await img.png().toBuffer() : await img.jpeg({ quality: 90 }).toBuffer();
      } catch {
        throw new AppError(415, 'UNSUPPORTED_FILE_TYPE', 'Không đọc được ảnh');
      }
    }
    // TODO(bảo mật): quét virus (ClamAV) trước khi đánh dấu READY — chưa có dịch vụ quét trong môi trường này.
    const id = newId();
    const key = `${purpose.toLowerCase()}/${ownerId}/${id}.${EXT[mime] ?? 'bin'}`;
    await this.storage.put(key, body, mime);
    const name = originalName ? originalName.replace(/[\u0000-\u001f\\/]/g, '_').slice(0, 200) : null;
    return this.prisma.upload.create({ data: { id, ownerId, purpose, status: 'READY', mime, size: body.length, storageKey: key, originalName: name, sha256: sha256(body.toString('base64')) } });
  }

  /** Lấy tệp của chính chủ, đúng mục đích; đánh dấu đã tham chiếu. */
  async own(ownerId: string, id: string, purpose: UploadPurpose): Promise<Upload> {
    const u = await this.prisma.upload.findUnique({ where: { id } });
    if (!u || u.ownerId !== ownerId || u.purpose !== purpose || u.status !== 'READY') throw Errors.validation({ upload_id: 'Tệp không hợp lệ' });
    if (!u.referencedAt) await this.prisma.upload.update({ where: { id }, data: { referencedAt: new Date() } });
    return u;
  }

  /** Xóa tệp không được tham chiếu sau 24 giờ. */
  async cleanup(): Promise<number> {
    const old = await this.prisma.upload.findMany({ where: { referencedAt: null, createdAt: { lt: new Date(Date.now() - 86400e3) } }, take: 500 });
    for (const u of old) {
      await this.storage.remove(u.storageKey).catch((e: Error) => this.log.warn(e.message));
      await this.prisma.upload.delete({ where: { id: u.id } }).catch(() => undefined);
    }
    return old.length;
  }
}
