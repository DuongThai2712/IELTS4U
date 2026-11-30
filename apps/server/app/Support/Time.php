<?php

namespace App\Support;

use Carbon\CarbonImmutable;
use DateTimeInterface;

/** Mọi thời điểm lưu UTC; trả ra API dạng ISO 8601 có mili giây (2026-11-30T01:02:03.456Z) như bản trước. */
final class Time
{
    public static function iso(DateTimeInterface|string|null $t): ?string
    {
        if ($t === null) {
            return null;
        }
        $c = $t instanceof DateTimeInterface ? CarbonImmutable::instance($t) : CarbonImmutable::parse($t, 'UTC');

        return $c->utc()->format('Y-m-d\TH:i:s.v\Z');
    }

    public static function now(): CarbonImmutable
    {
        return CarbonImmutable::now('UTC');
    }

    /** Chuỗi lưu vào cột DATETIME(3). */
    public static function db(?DateTimeInterface $t = null): string
    {
        return CarbonImmutable::instance($t ?? new \DateTimeImmutable('now'))->utc()->format('Y-m-d H:i:s.v');
    }

    public static function date(DateTimeInterface|string|null $t): ?string
    {
        if ($t === null) {
            return null;
        }

        return ($t instanceof DateTimeInterface ? CarbonImmutable::instance($t) : CarbonImmutable::parse($t, 'UTC'))->format('Y-m-d');
    }
}
