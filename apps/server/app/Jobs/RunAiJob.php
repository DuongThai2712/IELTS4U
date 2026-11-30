<?php

namespace App\Jobs;

use App\Services\Ai\AiJobsService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/** Job hàng đợi "ai": thử lại 3 lần, chờ tăng dần 5 → 10 → 20 giây (docs/02 mục 4.5). */
class RunAiJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public int $timeout = 600;

    public function __construct(public string $aiJobId)
    {
        $this->onQueue('ai');
    }

    public function backoff(): array
    {
        return [5, 10, 20];
    }

    public function handle(AiJobsService $jobs): void
    {
        $jobs->run($this->aiJobId, $this->attempts(), $this->tries);
    }
}
