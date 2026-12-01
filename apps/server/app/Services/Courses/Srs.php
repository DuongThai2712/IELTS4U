<?php

namespace App\Services\Courses;

/**
 * Lịch ôn thẻ (SCR43): SM-2 có bước học ngắn cho thẻ mới (giống Anki), 4 mức Học lại / Khó / Tốt / Dễ.
 * - Thẻ mới: Học lại 1 phút · Khó 6 phút · Tốt 1 ngày · Dễ 4 ngày.
 * - Thẻ đang ôn: Học lại về lại từ đầu; Khó ×1,2; Tốt ×hệ số dễ; Dễ ×hệ số dễ ×1,3.
 * Hệ số dễ (ease) bắt đầu 2,5, tối thiểu 1,3: Học lại −0,2 · Khó −0,15 · Dễ +0,15.
 */
final class Srs
{
    public const RATINGS = ['AGAIN', 'HARD', 'GOOD', 'EASY'];

    /** Thẻ đạt khoảng ôn từ 21 ngày được tính "Đã thuộc". */
    public const MATURE_DAYS = 21;

    /** @return array{ease: float, interval_days: int, repetitions: int, due_minutes: int} */
    public static function next(float $ease, int $interval, int $reps, string $rating): array
    {
        $new = $reps === 0;
        [$ease, $interval, $reps, $minutes] = match ($rating) {
            'AGAIN' => [max(1.3, $ease - 0.2), 0, 0, 1],
            'HARD' => $new ? [$ease, 0, 0, 6] : [max(1.3, $ease - 0.15), max($interval + 1, (int) round($interval * 1.2)), $reps + 1, 0],
            'GOOD' => [$ease, $new ? 1 : max($interval + 1, (int) round($interval * $ease)), $reps + 1, 0],
            'EASY' => [$ease + 0.15, $new ? 4 : max($interval + 1, (int) round($interval * $ease * 1.3)), $reps + 1, 0],
        };
        $interval = min($interval, 3650);

        return ['ease' => round($ease, 2), 'interval_days' => $interval, 'repetitions' => $reps, 'due_minutes' => $minutes ?: $interval * 1440];
    }

    /** Nhãn khoảng ôn trên nút: "< 1 phút", "6 phút", "1 ngày", "2 tháng". */
    public static function label(int $minutes): string
    {
        return match (true) {
            $minutes <= 1 => '< 1 phút',
            $minutes < 60 => "$minutes phút",
            $minutes < 1440 => intdiv($minutes, 60).' giờ',
            $minutes < 43200 => intdiv($minutes, 1440).' ngày',
            $minutes < 525600 => intdiv($minutes, 43200).' tháng',
            default => intdiv($minutes, 525600).' năm',
        };
    }

    /** Khoảng ôn của cả 4 mức (hiển thị dưới nút). */
    public static function preview(float $ease, int $interval, int $reps): array
    {
        $out = [];
        foreach (self::RATINGS as $r) {
            $out[$r] = self::label(self::next($ease, $interval, $reps, $r)['due_minutes']);
        }

        return $out;
    }
}
