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

    /** Giao diện HTML chung của EM01/EM02 (resources/views/emails/action.blade.php). */
    private static function action(array $v): string
    {
        return view('emails.action', $v + ['origin' => rtrim(config('ielts.web_origin'), '/'), 'support' => config('ielts.support_email')])->render();
    }

    /** EM01 · Email xác thực (108:302). */
    public static function verifyEmail(string $name, string $link): array
    {
        $intro = 'Cảm ơn bạn đã đăng kí IELTS4U. Nhấn nút bên dưới để xác thực email và bắt đầu ôn luyện.';
        $note = 'Link có hiệu lực 24 giờ. Nếu bạn không tạo tài khoản, hãy bỏ qua email này.';
        $html = self::action(['title' => 'XÁC THỰC EMAIL IELTS4U', 'name' => $name, 'intro' => $intro, 'button' => 'Xác thực email', 'link' => $link, 'note' => $note,
            'buttonGap' => 36, 'afterButton' => 50, 'footerGap' => 124]);

        return ['IELTS4U - Xác thực email của bạn', $html, "Xin chào $name,\n$intro\n$link\n$note"];
    }

    /** EM02 · Email đặt lại mật khẩu (130:729). */
    public static function resetPassword(string $name, string $link): array
    {
        $intro = 'Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn. Nhấn nút bên dưới để tạo mật khẩu mới';
        $note = 'Link hết hạn sau 30 phút. Nếu bạn không yêu cầu, hãy bỏ qua email này - mật khẩu của bạn sẽ không thay đổi';
        $html = self::action(['title' => 'ĐẶT LẠI MẬT KHẨU IELTS4U', 'name' => $name, 'intro' => $intro, 'button' => 'Đặt lại mật khẩu', 'link' => $link, 'note' => $note,
            'buttonGap' => 25, 'afterButton' => 34, 'footerGap' => 98]);

        return ['IELTS4U - Đặt lại mật khẩu', $html, "Xin chào $name,\n$intro\n$link\n$note"];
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
