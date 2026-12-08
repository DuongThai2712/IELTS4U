<?php

namespace App\Services;

use App\Models\IpBlock;
use App\Support\Ip;
use Illuminate\Support\Facades\Cache;

class IpBlockService
{
    public function invalidate(): void
    {
        Cache::forget('ipblocks');
    }

    public function isBlocked(string $ip): bool
    {
        $list = Cache::remember('ipblocks', 15, fn () => IpBlock::query()->get(['cidr', 'expires_at'])->map(fn ($r) => [$r->cidr, $r->expires_at?->getTimestamp()])->all());
        $now = time();
        foreach ($list as [$cidr, $exp]) {
            if ((! $exp || $exp > $now) && Ip::inCidr($ip, $cidr)) {
                return true;
            }
        }

        return false;
    }
}
