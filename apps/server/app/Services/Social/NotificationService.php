<?php

namespace App\Services\Social;

use App\Models\User;
use App\Support\Crypto;
use App\Support\Time;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Thông báo trong ứng dụng (NT-01…NT-06 và 4 loại bổ sung — docs/15 ý 11, 12).
 * Câu hiển thị (text) và đường dẫn (link) được dựng khi tạo; với tin nhắn, câu chứa trích đoạn tin nên được mã hóa khi lưu.
 * Tạo thông báo không bao giờ được làm hỏng thao tác chính (bọc try/catch).
 */
class NotificationService
{
    public const TYPES = ['FRIEND_REQUEST_RECEIVED', 'FRIEND_REQUEST_ACCEPTED', 'MESSAGE_RECEIVED', 'CONTENT_APPROVED', 'CONTENT_REJECTED', 'ROLE_CHANGED',
        'ATTEMPT_GRADED', 'POST_REPLY', 'CONTENT_WARNING', 'STUDY_REMINDER'];

    public static function notify(string $userId, string $type, string $text, ?string $link, ?string $actorId = null, ?string $groupKey = null, array $extra = []): void
    {
        try {
            $data = ['link' => $link] + $extra + ($type === 'MESSAGE_RECEIVED' ? ['text_enc' => Crypt::encryptString($text)] : ['text' => $text]);
            $now = Time::db();
            // Tin nhắn: gộp theo hội thoại — còn thông báo chưa đọc của hội thoại này thì cập nhật thay vì tạo mới.
            $existing = $groupKey ? DB::table('notifications')->where(['user_id' => $userId, 'group_key' => $groupKey])->whereNull('read_at')->value('id') : null;
            if ($existing) {
                DB::table('notifications')->where('id', $existing)->update(['data' => json_encode($data, JSON_UNESCAPED_UNICODE), 'actor_id' => $actorId, 'created_at' => $now]);
                $id = $existing;
            } else {
                $id = Crypto::newId();
                DB::table('notifications')->insert(['id' => $id, 'user_id' => $userId, 'type' => $type, 'actor_id' => $actorId, 'group_key' => $groupKey,
                    'data' => json_encode($data, JSON_UNESCAPED_UNICODE), 'created_at' => $now]);
            }
            Realtime::push($userId, 'notification.new', ['id' => $id, 'type' => $type, 'text' => $text, 'link' => $link]);
        } catch (Throwable $e) {
            Log::warning("Tạo thông báo $type lỗi: ".$e->getMessage());
        }
    }

    public static function text(object $n): string
    {
        $d = json_decode((string) $n->data, true) ?: [];
        if (isset($d['text_enc'])) {
            try {
                return Crypt::decryptString($d['text_enc']);
            } catch (Throwable) {
                return 'Tin nhắn mới';
            }
        }

        return (string) ($d['text'] ?? '');
    }

    public static function quote(string $s, int $n = 60): string
    {
        $s = trim(preg_replace('/\s+/u', ' ', $s));

        return mb_strlen($s) > $n ? mb_substr($s, 0, $n - 1).'…' : $s;
    }

    public static function nameOf(?string $uid): string
    {
        return SocialService::name($uid ? User::find($uid) : null);
    }
}
