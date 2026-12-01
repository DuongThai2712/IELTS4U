<?php

namespace App\Services;

use App\Models\Upload;
use App\Support\ApiError;
use App\Support\Crypto;
use App\Support\Time;
use finfo;
use Illuminate\Support\Facades\Log;
use Throwable;

/** Tải tệp lên (docs/02 mục 1.6): kiểm tra nội dung tệp, kích thước, xóa EXIF ảnh. */
class UploadsService
{
    public const MB = 1048576;

    private const IMG = ['image/jpeg' => 'image/jpeg', 'image/png' => 'image/png'];

    private const AUDIO = ['audio/webm' => 'audio/webm', 'video/webm' => 'audio/webm', 'audio/ogg' => 'audio/ogg', 'audio/opus' => 'audio/ogg', 'audio/mpeg' => 'audio/mpeg', 'audio/mp3' => 'audio/mpeg', 'audio/x-m4a' => 'audio/mp4', 'audio/mp4' => 'audio/mp4', 'video/mp4' => 'audio/mp4'];

    private const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

    public const PURPOSE_FROM_API = ['avatar' => 'AVATAR', 'handwriting' => 'HANDWRITING', 'speaking_answer' => 'SPEAKING_ANSWER', 'chat_attachment' => 'CHAT_ATTACHMENT', 'message_file' => 'MESSAGE_FILE',
        'contribution' => 'CONTRIBUTION', 'cover' => 'COVER', 'lesson_file' => 'LESSON_FILE', 'subtitle' => 'SUBTITLE', 'flashcard_audio' => 'FLASHCARD_AUDIO'];

    /** Mục đích chỉ Contributor trở lên được tải (soạn nội dung). */
    public const AUTHOR_PURPOSES = ['CONTRIBUTION', 'COVER', 'LESSON_FILE', 'SUBTITLE', 'FLASHCARD_AUDIO'];

    private const EXT = ['text/vtt' => 'vtt', 'image/jpeg' => 'jpg', 'image/png' => 'png', 'audio/webm' => 'webm', 'audio/ogg' => 'ogg', 'audio/mpeg' => 'mp3', 'audio/mp4' => 'm4a', 'application/pdf' => 'pdf', self::DOCX => 'docx'];

    public function __construct(private StorageService $storage) {}

    /** Quy tắc theo mục đích: [maxBytes, accept(MIME nhận → MIME lưu), label]. */
    public static function rule(string $purpose): array
    {
        return match ($purpose) {
            'AVATAR' => [2 * self::MB, self::IMG, 'JPG, PNG tối đa 2 MB'],
            'HANDWRITING' => [10 * self::MB, self::IMG, 'JPG, PNG tối đa 10 MB'],
            'SPEAKING_ANSWER' => [15 * self::MB, self::AUDIO, 'WebM, OGG, MP3, M4A tối đa 15 MB'],
            'CHAT_ATTACHMENT' => [5 * self::MB, self::IMG + ['application/pdf' => 'application/pdf', self::DOCX => self::DOCX], 'Ảnh JPG/PNG, PDF, DOCX dưới 5 MB'],
            // Tệp gửi trong tin nhắn (SCR-20, vòng 25 ý 8): ảnh JPG/PNG hoặc PDF tối đa 10 MB.
            'MESSAGE_FILE' => [10 * self::MB, self::IMG + ['application/pdf' => 'application/pdf'], 'Ảnh JPG/PNG hoặc PDF tối đa 10 MB'],
            // Tệp đính kèm tài liệu (SCR29): PDF, DOCX, MP3, PNG ≤ 20 MB (thêm JPG cho ảnh chụp đề).
            'CONTRIBUTION' => [20 * self::MB, self::IMG + ['application/pdf' => 'application/pdf', self::DOCX => self::DOCX, 'audio/mpeg' => 'audio/mpeg'], 'PDF, DOCX, MP3, PNG tối đa 20 MB'],
            'COVER' => [5 * self::MB, self::IMG, 'Ảnh JPG, PNG tối đa 5 MB'],
            'LESSON_FILE' => [20 * self::MB, self::IMG + ['application/pdf' => 'application/pdf', self::DOCX => self::DOCX, 'audio/mpeg' => 'audio/mpeg'], 'PDF, DOCX, MP3, ảnh tối đa 20 MB'],
            'SUBTITLE' => [1 * self::MB, ['text/vtt' => 'text/vtt'], 'Phụ đề WebVTT (.vtt) tối đa 1 MB'],
            'FLASHCARD_AUDIO' => [5 * self::MB, ['audio/mpeg' => 'audio/mpeg', 'audio/ogg' => 'audio/ogg', 'audio/webm' => 'audio/webm', 'audio/mp4' => 'audio/mp4'], 'MP3, OGG tối đa 5 MB'],
            'EXAM_MEDIA' => [200 * self::MB, self::IMG + self::AUDIO + ['application/pdf' => 'application/pdf'], 'Ảnh, audio, PDF'],
        };
    }

    /** Nhận dạng loại tệp theo nội dung (magic bytes), không tin đuôi tệp / Content-Type. */
    private static function sniff(string $buf): ?string
    {
        if (str_starts_with($buf, "\xFF\xD8\xFF")) {
            return 'image/jpeg';
        }
        if (str_starts_with($buf, "\x89PNG\r\n\x1a\n")) {
            return 'image/png';
        }
        if (str_starts_with($buf, '%PDF-')) {
            return 'application/pdf';
        }
        if (str_starts_with($buf, "\x1A\x45\xDF\xA3")) {
            return 'audio/webm';
        }
        if (str_starts_with($buf, 'OggS')) {
            return 'audio/ogg';
        }
        if (str_starts_with($buf, 'ID3') || (strlen($buf) > 1 && ord($buf[0]) === 0xFF && (ord($buf[1]) & 0xE0) === 0xE0)) {
            return 'audio/mpeg';
        }
        if (substr($buf, 4, 4) === 'ftyp') {
            return 'audio/mp4';
        }
        if (str_starts_with(ltrim($buf, "\xEF\xBB\xBF"), 'WEBVTT')) {
            return 'text/vtt';
        }
        if (str_starts_with($buf, "PK\x03\x04")) {
            // Office Open XML: kiểm tra có word/document.xml.
            $tmp = tempnam(sys_get_temp_dir(), 'dx');
            file_put_contents($tmp, $buf);
            $zip = new \ZipArchive;
            $opened = $zip->open($tmp) === true;
            $ok = $opened && $zip->locateName('word/document.xml') !== false;
            if ($opened) {
                $zip->close();
            }
            @unlink($tmp);

            return $ok ? self::DOCX : null;
        }
        $m = (new finfo(FILEINFO_MIME_TYPE))->buffer($buf);

        return $m && str_starts_with($m, 'audio/') ? $m : null;
    }

    /** Giải mã rồi mã hóa lại ảnh để xóa EXIF (vị trí GPS) và dữ liệu ẩn. */
    private static function reencode(string $buf, string $mime): string
    {
        $info = @getimagesizefromstring($buf);
        if (! $info || $info[0] * $info[1] > 40_000_000) {
            throw new ApiError(415, 'UNSUPPORTED_FILE_TYPE', 'Không đọc được ảnh');
        }
        $img = @imagecreatefromstring($buf);
        if (! $img) {
            throw new ApiError(415, 'UNSUPPORTED_FILE_TYPE', 'Không đọc được ảnh');
        }
        if ($mime === 'image/jpeg' && function_exists('exif_read_data')) {
            // Xoay theo hướng chụp trước khi bỏ EXIF.
            $o = @exif_read_data('data://image/jpeg;base64,'.base64_encode($buf))['Orientation'] ?? 1;
            $img = match ((int) $o) {
                3 => imagerotate($img, 180, 0), 6 => imagerotate($img, -90, 0), 8 => imagerotate($img, 90, 0), default => $img
            };
        }
        ob_start();
        if ($mime === 'image/png') {
            imagesavealpha($img, true);
            imagepng($img, null, 6);
        } else {
            imagejpeg($img, null, 90);
        }

        return (string) ob_get_clean();
    }

    public function create(string $ownerId, string $purpose, string $buf, ?string $originalName): Upload
    {
        [$max, $accept, $label] = self::rule($purpose);
        if ($buf === '') {
            throw ApiError::validation(['file' => 'Tệp rỗng']);
        }
        if (strlen($buf) > $max) {
            throw new ApiError(413, 'FILE_TOO_LARGE', "Tệp quá lớn ($label)");
        }
        $sniffed = self::sniff($buf);
        $mime = $sniffed ? ($accept[$sniffed] ?? null) : null;
        if (! $mime) {
            throw new ApiError(415, 'UNSUPPORTED_FILE_TYPE', "Định dạng tệp không được hỗ trợ ($label)");
        }
        $body = str_starts_with($mime, 'image/') ? self::reencode($buf, $mime) : $buf;
        $id = Crypto::newId();
        $key = strtolower($purpose)."/$ownerId/$id.".(self::EXT[$mime] ?? 'bin');
        $this->storage->put($key, $body, $mime);
        $name = $originalName ? mb_substr(preg_replace('/[\x00-\x1f\\\\\/]/u', '_', $originalName), 0, 200) : null;

        return Upload::create(['id' => $id, 'owner_id' => $ownerId, 'purpose' => $purpose, 'status' => 'READY', 'mime' => $mime, 'size' => strlen($body), 'storage_key' => $key, 'original_name' => $name, 'sha256' => hash('sha256', $body), 'created_at' => Time::now()]);
    }

    /** Lấy tệp của chính chủ, đúng mục đích; đánh dấu đã tham chiếu. */
    public function own(string $ownerId, string $id, string $purpose): Upload
    {
        $u = Upload::find($id);
        if (! $u || $u->owner_id !== $ownerId || $u->purpose !== $purpose || $u->status !== 'READY') {
            throw ApiError::validation(['upload_id' => 'Tệp không hợp lệ']);
        }
        if (! $u->referenced_at) {
            $u->update(['referenced_at' => Time::now()]);
        }

        return $u;
    }

    /** Xóa tệp không được tham chiếu sau 24 giờ. */
    public function cleanup(): int
    {
        $old = Upload::query()->whereNull('referenced_at')->where('created_at', '<', Time::db(Time::now()->subDay()))->limit(500)->get();
        foreach ($old as $u) {
            try {
                $this->storage->remove($u->storage_key);
            } catch (Throwable $e) {
                Log::warning($e->getMessage());
            }
            $u->delete();
        }

        return $old->count();
    }
}
