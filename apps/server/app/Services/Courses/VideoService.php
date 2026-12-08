<?php

namespace App\Services\Courses;

use App\Jobs\TranscodeVideo;
use App\Models\Video;
use App\Services\StorageService;
use App\Support\ApiError;
use App\Support\Crypto;
use App\Support\Time;
use Illuminate\Support\Facades\Log;
use Symfony\Component\Process\Process;
use Throwable;

/**
 * Video bài giảng (docs/02 mục 7.3, quyết định vòng 22: HLS):
 * tải lên theo từng phần (chống đứt mạng, tiếp tục được) → chuyển mã sang HLS bằng ffmpeg trong hàng đợi →
 * phát qua đường dẫn có token ký tạm thời.
 */
class VideoService
{
    public const MAX_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB

    public const CHUNK_BYTES = 8 * 1024 * 1024;

    public function __construct(private StorageService $storage) {}

    private function tmpPath(Video $v): string
    {
        $dir = storage_path('app/video-upload');
        if (! is_dir($dir)) {
            mkdir($dir, 0750, true);
        }

        return "$dir/$v->id.part";
    }

    public function create(string $ownerId, int $size, ?string $name): Video
    {
        if ($size <= 0 || $size > self::MAX_BYTES) {
            throw new ApiError(413, 'FILE_TOO_LARGE', 'Video tối đa 2 GB');
        }

        return Video::create(['id' => Crypto::newId(), 'owner_id' => $ownerId, 'status' => 'UPLOADING', 'size' => $size, 'received' => 0,
            'original_name' => $name ? mb_substr(preg_replace('/[\x00-\x1f\\\\\/]/u', '_', $name), 0, 200) : null, 'created_at' => Time::now()]);
    }

    /** Nhận một phần tại vị trí offset; phần trùng (gửi lại sau khi đứt mạng) được bỏ qua. */
    public function chunk(Video $v, int $offset, string $data): Video
    {
        if ($v->status !== 'UPLOADING') {
            throw new ApiError(409, 'INVALID_STATE', 'Video đã tải xong');
        }
        if ($offset !== $v->received) {
            throw new ApiError(409, 'OFFSET_MISMATCH', 'Sai vị trí tải lên', ['received' => $v->received]);
        }
        if ($data === '' || strlen($data) > self::CHUNK_BYTES || $offset + strlen($data) > $v->size) {
            throw ApiError::validation(['chunk' => 'Phần tải lên không hợp lệ']);
        }
        if ($offset === 0 && ! self::looksLikeVideo($data)) {
            throw new ApiError(415, 'UNSUPPORTED_FILE_TYPE', 'Chỉ nhận video MP4, MOV, WebM');
        }
        file_put_contents($this->tmpPath($v), $data, $offset === 0 ? 0 : FILE_APPEND);
        $v->update(['received' => $offset + strlen($data)]);
        if ($v->received === $v->size) {
            $v->update(['status' => 'PROCESSING', 'progress' => 0]);
            TranscodeVideo::dispatch($v->id);
        }

        return $v;
    }

    private static function looksLikeVideo(string $head): bool
    {
        return substr($head, 4, 4) === 'ftyp' || str_starts_with($head, "\x1A\x45\xDF\xA3");
    }

    /** Chạy ffmpeg: video H.264 + AAC, đoạn 6 giây, ghi % tiến độ. */
    public function transcode(Video $v): void
    {
        $src = $this->tmpPath($v);
        $out = sys_get_temp_dir()."/hls-$v->id";
        @mkdir($out, 0750, true);
        try {
            $probe = new Process(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', $src]);
            $probe->run();
            $duration = (float) trim($probe->getOutput());
            if ($duration <= 0) {
                throw new \RuntimeException('Không đọc được video');
            }
            $p = new Process(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', $src, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23',
                '-vf', 'scale=-2:min(720\,ih)', '-c:a', 'aac', '-b:a', '128k', '-ac', '2', '-f', 'hls', '-hls_time', '6', '-hls_playlist_type', 'vod',
                '-hls_segment_filename', "$out/seg%04d.ts", '-progress', 'pipe:1', "$out/index.m3u8"]);
            $p->setTimeout(6 * 3600);
            $p->start();
            $last = 0;
            foreach ($p as $type => $chunk) {
                if ($type === Process::OUT && preg_match_all('/out_time_us=(\d+)/', $chunk, $m)) {
                    $pct = (int) min(99, end($m[1]) / 1e6 / $duration * 100);
                    if ($pct >= $last + 5) {
                        $v->update(['progress' => $pct]);
                        $last = $pct;
                    }
                }
            }
            if (! $p->isSuccessful()) {
                throw new \RuntimeException('ffmpeg: '.mb_substr($p->getErrorOutput(), 0, 300));
            }
            $prefix = "videos/$v->id";
            foreach (glob("$out/*") as $f) {
                $this->storage->put("$prefix/".basename($f), (string) file_get_contents($f), str_ends_with($f, '.m3u8') ? 'application/vnd.apple.mpegurl' : 'video/mp2t');
            }
            $v->update(['status' => 'READY', 'progress' => 100, 'hls_prefix' => $prefix, 'duration_seconds' => (int) round($duration), 'error' => null]);
            @unlink($src);
        } catch (Throwable $e) {
            Log::warning("Chuyển mã video $v->id lỗi: ".$e->getMessage());
            $v->update(['status' => 'FAILED', 'error' => mb_substr($e->getMessage(), 0, 500)]);
        } finally {
            array_map('unlink', glob("$out/*") ?: []);
            @rmdir($out);
        }
    }

    // ───────────── Phát HLS ─────────────

    private static function sign(string $videoId, string $userId, int $exp): string
    {
        return Crypto::b64url(hash_hmac('sha256', "hls\n$videoId\n$userId\n$exp", (string) config('ielts.file_url_secret'), true));
    }

    /** Đường dẫn danh sách phát (3 giờ) cho người dùng đã được phép xem bài. */
    public static function playlistUrl(string $videoId, string $userId): string
    {
        $exp = time() + 3 * 3600;

        return "/api/v1/videos/$videoId/hls/index.m3u8?".http_build_query(['u' => $userId, 'exp' => $exp, 'sig' => self::sign($videoId, $userId, $exp)]);
    }

    /** Trả tệp HLS; danh sách phát được viết lại để mỗi đoạn mang cùng token. */
    public function serve(string $videoId, string $file, string $user, int $exp, string $sig): array
    {
        if ($exp < time() || ! hash_equals(self::sign($videoId, $user, $exp), $sig) || ! preg_match('/^(index\.m3u8|seg\d{4}\.ts)$/', $file)) {
            throw new ApiError(403, 'URL_EXPIRED', 'Liên kết đã hết hạn');
        }
        $v = Video::find($videoId);
        if (! $v || $v->status !== 'READY') {
            throw ApiError::notFound();
        }
        $buf = $this->storage->get("$v->hls_prefix/$file");
        if ($file === 'index.m3u8') {
            $q = http_build_query(['u' => $user, 'exp' => $exp, 'sig' => $sig]);
            $buf = preg_replace('/^(seg\d{4}\.ts)$/m', "$1?$q", $buf);

            return [$buf, 'application/vnd.apple.mpegurl'];
        }

        return [$buf, 'video/mp2t'];
    }

    public function delete(Video $v): void
    {
        if ($v->hls_prefix) {
            foreach (range(0, 9999) as $i) {
                $key = sprintf('%s/seg%04d.ts', $v->hls_prefix, $i);
                try {
                    $this->storage->get($key);
                } catch (Throwable) {
                    break;
                }
                $this->storage->remove($key);
            }
            $this->storage->remove("$v->hls_prefix/index.m3u8");
        }
        @unlink($this->tmpPath($v));
        $v->delete();
    }
}
