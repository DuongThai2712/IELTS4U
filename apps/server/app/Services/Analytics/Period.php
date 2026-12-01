<?php

namespace App\Services\Analytics;

use App\Support\ApiError;
use App\Support\Time;
use Carbon\CarbonImmutable;

/**
 * Khoảng thời gian [from, to) tính theo giờ Việt Nam (ngày, tuần cắt lúc 00:00 giờ VN).
 * Quy tắc chia cột (docs/14, ý 2 và 10):
 * - 7 ngày → theo ngày; 30/90 ngày → theo tuần (các khối 7 ngày tính từ đầu kỳ, khối cuối có thể ngắn hơn);
 * - Tùy chọn → theo ngày nếu ≤ 31 ngày, dài hơn thì theo tuần.
 */
final class Period
{
    public const TZ = 'Asia/Ho_Chi_Minh';

    public const RANGES = ['7d' => 7, '30d' => 30, '90d' => 90];

    public function __construct(public CarbonImmutable $from, public CarbonImmutable $to, public string $key = 'custom') {}

    public static function nowLocal(): CarbonImmutable
    {
        return CarbonImmutable::now(self::TZ);
    }

    /** n ngày gần nhất, tính cả hôm nay. */
    public static function lastDays(int $n, string $key = 'custom'): self
    {
        $to = self::nowLocal()->startOfDay()->addDay();

        return new self($to->subDays($n), $to, $key);
    }

    public static function today(): self
    {
        return self::lastDays(1, 'today');
    }

    /** range ∈ 7d|30d|90d|custom (custom cần from/to dạng Y-m-d, tính cả hai đầu, tối đa 366 ngày). */
    public static function fromInput(?string $range, ?string $from = null, ?string $to = null, string $default = '30d'): self
    {
        $range = $range ?: $default;
        if ($range === 'custom') {
            if (! $from || ! $to) {
                throw ApiError::validation(['from' => 'Vui lòng chọn khoảng thời gian']);
            }
            try {
                $f = CarbonImmutable::createFromFormat('!Y-m-d', $from, self::TZ);
                $t = CarbonImmutable::createFromFormat('!Y-m-d', $to, self::TZ)->addDay();
            } catch (\Throwable) {
                throw ApiError::validation(['from' => 'Ngày không hợp lệ']);
            }
            if (! $f || ! $t || $t <= $f || $f->diffInDays($t) > 366) {
                throw ApiError::validation(['from' => 'Khoảng thời gian không hợp lệ (tối đa 366 ngày)']);
            }

            return new self($f, $t, 'custom');
        }
        if (! isset(self::RANGES[$range])) {
            throw ApiError::validation(['range' => 'Giá trị không hợp lệ']);
        }

        return self::lastDays(self::RANGES[$range], $range);
    }

    /** Kỳ liền trước, cùng độ dài (để tính "so với kỳ trước"). */
    public function previous(): self
    {
        $len = $this->from->diffInSeconds($this->to);

        return new self($this->from->subSeconds($len), $this->from, $this->key);
    }

    public function days(): int
    {
        return (int) round($this->from->diffInDays($this->to));
    }

    /** [from, to) dạng chuỗi UTC để so với cột DATETIME. */
    public function db(): array
    {
        return [Time::db($this->from), Time::db($this->to)];
    }

    public function unit(): string
    {
        return $this->key === '7d' || ($this->key !== '30d' && $this->key !== '90d' && $this->days() <= 31) ? 'day' : 'week';
    }

    /**
     * Các cột của biểu đồ: [{from, to, label}] theo giờ VN.
     *
     * @param  'day'|'week'  $unit
     * @param  'weekday'|'date'|'index'  $labels  T2…CN, dd/mm, hoặc "Tuần n"
     */
    public function buckets(string $unit, string $labels = 'index'): array
    {
        $step = $unit === 'day' ? 1 : 7;
        $out = [];
        $i = 0;
        for ($c = $this->from; $c < $this->to; $c = $c->addDays($step)) {
            $end = $c->addDays($step) < $this->to ? $c->addDays($step) : $this->to;
            $i++;
            $label = match ($labels) {
                'weekday' => $c->dayOfWeek === 0 ? 'CN' : 'T'.($c->dayOfWeek + 1),
                'date' => $c->format('d/m'),
                default => $unit === 'day' ? $c->format('d/m') : "Tuần $i",
            };
            $out[] = ['from' => $c, 'to' => $end, 'label' => $label, 'start' => $c->format('Y-m-d'), 'end' => $end->subDay()->format('Y-m-d')];
        }

        return $out;
    }

    /** Chỉ số cột chứa thời điểm $t (UTC hoặc có múi giờ); null nếu ngoài kỳ. */
    public static function bucketIndex(array $buckets, CarbonImmutable|string $t): ?int
    {
        $x = ($t instanceof CarbonImmutable ? $t : CarbonImmutable::parse($t, 'UTC'))->setTimezone(self::TZ);
        foreach ($buckets as $i => $b) {
            if ($x >= $b['from'] && $x < $b['to']) {
                return $i;
            }
        }

        return null;
    }

    /** % thay đổi so với kỳ trước (làm tròn số nguyên); null khi kỳ trước bằng 0. */
    public static function delta(float|int $now, float|int $prev): ?int
    {
        return $prev > 0 ? (int) round(($now - $prev) / $prev * 100) : null;
    }

    public function toArray(): array
    {
        return ['range' => $this->key, 'from' => $this->from->format('Y-m-d'), 'to' => $this->to->subDay()->format('Y-m-d'), 'unit' => $this->unit()];
    }
}
