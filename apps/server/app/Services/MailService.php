<?php

namespace App\Services;

use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

class MailService
{
    /** Hộp thư giả cho kiểm thử (chỉ ghi khi APP_ENV=testing). */
    public static array $outbox = [];

    public function send(string $to, string $subject, string $html, string $text): void
    {
        if (app()->environment('testing')) {
            self::$outbox[] = ['to' => $to, 'subject' => $subject, 'text' => $text];

            return;
        }
        try {
            Mail::html($html, fn ($m) => $m->to($to)->subject($subject));
        } catch (Throwable $e) {
            // Không ném lỗi ra ngoài để tránh lộ thông tin tài khoản qua thời gian/lỗi phản hồi.
            Log::error('Gửi email thất bại: '.$e->getMessage());
        }
    }

    // Nội dung email. Giao diện HTML theo EM01/EM02 sẽ dựng ở bước giao diện email.
    public static function verifyEmail(string $name, string $link): array
    {
        return ['IELTS4U - Xác thực email của bạn', '<p>Xin chào '.e($name).',</p><p><a href="'.e($link).'">Xác thực email</a></p><p>Liên kết hết hạn sau 24 giờ.</p>', "Xin chào $name,\nHãy xác thực email bằng liên kết sau (hết hạn sau 24 giờ): $link"];
    }

    public static function resetPassword(string $name, string $link): array
    {
        return ['IELTS4U - Đặt lại mật khẩu', '<p>Xin chào '.e($name).',</p><p><a href="'.e($link).'">Đặt lại mật khẩu</a></p><p>Link hết hạn sau 30 phút. Nếu bạn không yêu cầu, hãy bỏ qua email này.</p>', "Xin chào $name,\nĐặt lại mật khẩu tại: $link\nLink hết hạn sau 30 phút. Nếu bạn không yêu cầu, hãy bỏ qua email này."];
    }

    public static function emailAlreadyUsed(): array
    {
        $t = 'Có người vừa dùng email này để đăng ký tài khoản IELTS4U. Nếu là bạn, hãy đăng nhập hoặc dùng "Quên mật khẩu". Nếu không, bạn có thể bỏ qua email này.';

        return ['IELTS4U - Có người vừa dùng email của bạn để đăng ký', '<p>'.e($t).'</p>', $t];
    }

    public static function passwordChanged(): array
    {
        $t = 'Mật khẩu tài khoản IELTS4U của bạn vừa được đặt lại. Mọi thiết bị đã được đăng xuất.';

        return ['IELTS4U - Mật khẩu của bạn đã được thay đổi', '<p>'.e($t).'</p>', $t];
    }
}
