import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';

/** Lỗi nghiệp vụ theo định dạng docs/02 mục 1.4. */
export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: Record<string, unknown>,
    public readonly headers?: Record<string, string>,
  ) {
    super(message);
  }
}

export const Errors = {
  validation: (fields: Record<string, string>) =>
    new AppError(400, 'VALIDATION_FAILED', 'Dữ liệu không hợp lệ', { fields }),
  unauthenticated: () => new AppError(401, 'UNAUTHENTICATED', 'Vui lòng đăng nhập'),
  forbidden: () => new AppError(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này'),
  notFound: () => new AppError(404, 'NOT_FOUND', 'Không tìm thấy'),
  rateLimited: (retryAfter: number, message = 'Bạn đã yêu cầu quá nhiều lần. Vui lòng thử lại sau!') =>
    new AppError(429, 'RATE_LIMITED', message, { retry_after_seconds: retryAfter }, { 'Retry-After': String(retryAfter) }),
};

@Catch()
export class AppExceptionFilter implements ExceptionFilter {
  private readonly log = new Logger('Error');

  catch(err: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request & { id?: string }>();
    const requestId = req.id;

    if (err instanceof AppError) {
      if (err.headers) for (const [k, v] of Object.entries(err.headers)) res.setHeader(k, v);
      res.status(err.status).json({
        error: { code: err.code, message: err.message, details: err.details, request_id: requestId },
      });
      return;
    }
    if (err instanceof HttpException) {
      const status = err.getStatus();
      const code = status === 404 ? 'NOT_FOUND' : status === 413 ? 'PAYLOAD_TOO_LARGE' : 'HTTP_ERROR';
      res.status(status).json({ error: { code, message: err.message, request_id: requestId } });
      return;
    }
    // Lỗi không lường trước: không lộ chi tiết ra ngoài.
    this.log.error({ requestId, err: err instanceof Error ? err.stack : String(err) });
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Đã xảy ra lỗi. Vui lòng thử lại.', request_id: requestId } });
  }
}
