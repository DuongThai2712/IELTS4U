<?php

namespace App\Jobs;

use App\Models\Video;
use App\Services\Courses\VideoService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/** Chuyển mã video bài giảng sang HLS (hàng đợi "video", chạy lâu). */
class TranscodeVideo implements ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    public int $timeout = 21600;

    public function __construct(public string $videoId)
    {
        $this->onQueue('video');
    }

    public function handle(VideoService $videos): void
    {
        $v = Video::find($this->videoId);
        if ($v && $v->status === 'PROCESSING') {
            $videos->transcode($v);
        }
    }
}
