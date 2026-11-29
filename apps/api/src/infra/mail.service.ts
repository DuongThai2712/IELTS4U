import { Injectable, Logger } from '@nestjs/common';
import nodemailer, { Transporter } from 'nodemailer';
import { config } from '../config';

@Injectable()
export class MailService {
  private readonly log = new Logger('Mail');
  private transporter: Transporter =
    config().SMTP_URL === 'json' ? nodemailer.createTransport({ jsonTransport: true }) : nodemailer.createTransport(config().SMTP_URL);
  /** Hộp thư giả cho kiểm thử (chỉ dùng khi NODE_ENV=test). */
  static readonly outbox: { to: string; subject: string; text: string }[] = [];

  async send(to: string, subject: string, html: string, text: string) {
    if (config().NODE_ENV === 'test') MailService.outbox.push({ to, subject, text });
    // Môi trường phát triển không có SMTP: in nội dung email ra log (không bao giờ dùng ở production).
    if (config().SMTP_URL === 'json' && config().NODE_ENV === 'development') this.log.log(`[DEV MAIL] to=${to} | ${subject} | ${text}`);
    try {
      await this.transporter.sendMail({ from: config().MAIL_FROM, to, subject, html, text });
    } catch (e) {
      // Không ném lỗi ra ngoài để tránh lộ thông tin tài khoản qua thời gian/lỗi phản hồi.
      this.log.error(`Gửi email thất bại: ${(e as Error).message}`);
    }
  }
}
