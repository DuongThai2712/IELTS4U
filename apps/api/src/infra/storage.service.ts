import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { config } from '../config';
import { safeEqual } from '../common/crypto';

/** Lưu trữ tệp: driver local (dev) hoặc S3/MinIO. Không có URL công khai vĩnh viễn (docs/02 mục 1.6). */
@Injectable()
export class StorageService {
  private s3?: S3Client;

  private get driver() {
    return config().STORAGE_DRIVER;
  }

  private client(): S3Client {
    if (!this.s3) {
      const c = config();
      this.s3 = new S3Client({
        region: c.S3_REGION,
        endpoint: c.S3_ENDPOINT,
        forcePathStyle: true,
        credentials: c.S3_ACCESS_KEY && c.S3_SECRET_KEY ? { accessKeyId: c.S3_ACCESS_KEY, secretAccessKey: c.S3_SECRET_KEY } : undefined,
      });
    }
    return this.s3;
  }

  /** Đường dẫn tuyệt đối trong thư mục lưu trữ; chặn ../ thoát khỏi thư mục. */
  private localPath(key: string): string {
    const root = resolve(config().STORAGE_DIR);
    const p = resolve(root, key);
    if (!p.startsWith(root + sep)) throw new Error('Khóa lưu trữ không hợp lệ');
    return p;
  }

  async put(key: string, body: Buffer, contentType: string): Promise<void> {
    if (this.driver === 'local') {
      const p = this.localPath(key);
      await mkdir(dirname(p), { recursive: true });
      await writeFile(p, body);
      return;
    }
    await this.client().send(new PutObjectCommand({ Bucket: config().S3_BUCKET, Key: key, Body: body, ContentType: contentType }));
  }

  async get(key: string): Promise<Buffer> {
    if (this.driver === 'local') return readFile(this.localPath(key));
    const r = await this.client().send(new GetObjectCommand({ Bucket: config().S3_BUCKET, Key: key }));
    return Buffer.from(await r.Body!.transformToByteArray());
  }

  async remove(key: string): Promise<void> {
    if (this.driver === 'local') return rm(this.localPath(key), { force: true });
    await this.client().send(new DeleteObjectCommand({ Bucket: config().S3_BUCKET, Key: key }));
  }

  private sign(key: string, exp: number, type: string) {
    return createHmac('sha256', config().FILE_URL_SECRET).update(`${key}\n${exp}\n${type}`).digest('base64url');
  }

  /** URL ký tạm thời (mặc định 5 phút). */
  async signedUrl(key: string, contentType: string, ttlSeconds = 300): Promise<{ url: string; expires_at: string }> {
    const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
    const expires_at = new Date(exp * 1000).toISOString();
    if (this.driver === 'local') {
      const q = new URLSearchParams({ key, exp: String(exp), type: contentType, sig: this.sign(key, exp, contentType) });
      return { url: `/api/v1/files/raw?${q}`, expires_at };
    }
    const url = await getSignedUrl(this.client(), new GetObjectCommand({ Bucket: config().S3_BUCKET, Key: key, ResponseContentType: contentType }), { expiresIn: ttlSeconds });
    return { url, expires_at };
  }

  verify(key: string, exp: number, type: string, sig: string): boolean {
    return Number.isFinite(exp) && exp * 1000 > Date.now() && safeEqual(sig, this.sign(key, exp, type));
  }
}
