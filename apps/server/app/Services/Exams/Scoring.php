<?php

namespace App\Services\Exams;

/** Chấm điểm Nghe/Đọc và quy đổi band theo bảng IELTS chính thức. */
final class Scoring
{
    /** [số câu đúng tối thiểu /40, band] */
    private const LISTENING = [[39, 9], [37, 8.5], [35, 8], [32, 7.5], [30, 7], [26, 6.5], [23, 6], [18, 5.5], [16, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [2, 2], [1, 1]];

    private const READING = [[39, 9], [37, 8.5], [35, 8], [33, 7.5], [30, 7], [27, 6.5], [23, 6], [19, 5.5], [15, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [2, 2], [1, 1]];

    /** Làm một phần đề (Practice) thì quy số câu đúng về thang 40 trước khi tra bảng. */
    public static function bandFromRaw(string $skill, int $correct, int $total): float
    {
        if (! $total) {
            return 0;
        }
        $raw = (int) round($correct / $total * 40);
        foreach ($skill === 'LISTENING' ? self::LISTENING : self::READING as [$min, $band]) {
            if ($raw >= $min) {
                return $band;
            }
        }

        return 0;
    }

    /** Band tổng = trung bình, làm tròn theo quy tắc IELTS (.25 → .5, .75 → lên 1). */
    public static function overallBand(array $bands): float
    {
        return self::roundHalf(array_sum($bands) / count($bands));
    }

    public static function roundHalf(float $x): float
    {
        $f = $x - floor($x);
        if ($f < 0.25) {
            return floor($x);
        }

        return $f < 0.75 ? floor($x) + 0.5 : floor($x) + 1;
    }

    /** Làm tròn XUỐNG tới 0.5 (điểm 1 task Writing). */
    public static function floorHalf(float $x): float
    {
        return floor($x * 2 + 1e-9) / 2;
    }

    /** Chuẩn hóa đáp án điền từ: bỏ khoảng trắng thừa, dấu câu đầu/cuối, không phân biệt hoa/thường. */
    public static function norm(string $s): string
    {
        $s = \Normalizer::normalize($s, \Normalizer::FORM_C) ?: $s;
        $s = trim(preg_replace('/\s+/u', ' ', mb_strtolower($s)));

        return preg_replace('/^[\s.,;:!?"\'()]+|[\s.,;:!?"\'()]+$/u', '', $s);
    }

    private static function words(string $s): int
    {
        $n = self::norm($s);

        return $n === '' ? 0 : count(explode(' ', $n));
    }

    /** Chấm 1 câu L/R. $key: { accept[] } | { choice } | { choices[] } */
    public static function isCorrect(string $type, ?array $key, mixed $value, ?int $wordLimit): bool
    {
        if (! $key || $value === null) {
            return false;
        }
        if ($type === 'MCQ_MULTI') {
            if (! is_array($value) || ! isset($key['choices'])) {
                return false;
            }
            $a = array_unique(array_map(fn ($v) => self::norm((string) $v), $value));
            $b = array_unique(array_map(fn ($v) => self::norm((string) $v), $key['choices']));
            sort($a);
            sort($b);

            return $a === $b;
        }
        $v = (string) (is_array($value) ? ($value[0] ?? '') : $value);
        if (self::norm($v) === '') {
            return false;
        }
        if (array_key_exists('choice', $key)) {
            return self::norm($v) === self::norm((string) $key['choice']);
        }
        if (isset($key['accept'])) {
            if ($wordLimit && self::words($v) > $wordLimit) {
                return false;
            }
            foreach ($key['accept'] as $a) {
                if (self::norm($a) === self::norm($v)) {
                    return true;
                }
            }
        }

        return false;
    }
}
