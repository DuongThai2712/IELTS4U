<?php

namespace App\Support;

/** Xử lý IP: gom IPv6 theo /64 để đếm giới hạn, che IP khi hiển thị, kiểm tra thuộc dải CIDR. */
final class Ip
{
    /** Bỏ tiền tố IPv4-mapped (::ffff:1.2.3.4). */
    public static function normalize(string $ip): string
    {
        $bin = @inet_pton($ip);
        if ($bin === false) {
            return $ip;
        }
        if (strlen($bin) === 16 && str_starts_with($bin, str_repeat("\0", 10)."\xff\xff")) {
            return inet_ntop(substr($bin, 12));
        }

        return inet_ntop($bin);
    }

    /** Khóa đếm giới hạn: IPv4 giữ nguyên, IPv6 gom theo /64 (docs/02 mục 11.3). */
    public static function bucket(string $ip): string
    {
        $n = self::normalize($ip);
        $bin = @inet_pton($n);
        if ($bin === false || strlen($bin) === 4) {
            return $n;
        }
        $parts = array_map(fn ($h) => dechex(hexdec($h)), str_split(bin2hex(substr($bin, 0, 8)), 4));

        return implode(':', $parts).'::/64';
    }

    /** Che IP khi hiển thị: 113.xx.xx.xx */
    public static function mask(string $ip): string
    {
        $n = self::normalize($ip);
        $bin = @inet_pton($n);
        if ($bin === false) {
            return 'xx.xx.xx.xx';
        }
        if (strlen($bin) === 4) {
            return explode('.', $n)[0].'.xx.xx.xx';
        }

        return dechex(hexdec(bin2hex(substr($bin, 0, 2)))).':xxxx:…';
    }

    /** [địa chỉ nhị phân, số bit] hoặc null nếu không hợp lệ. */
    public static function parseCidr(string $cidr): ?array
    {
        [$addr, $bits] = array_pad(explode('/', $cidr, 2), 2, null);
        $bin = @inet_pton($addr);
        if ($bin === false) {
            return null;
        }
        $max = strlen($bin) * 8;
        if ($bits === null) {
            return [$bin, $max];
        }
        if (! ctype_digit($bits) || (int) $bits > $max) {
            return null;
        }

        return [$bin, (int) $bits];
    }

    public static function inCidr(string $ip, string $cidr): bool
    {
        $range = self::parseCidr($cidr);
        $addr = @inet_pton(self::normalize($ip));
        if (! $range || $addr === false || strlen($addr) !== strlen($range[0])) {
            return false;
        }
        [$net, $bits] = $range;
        $bytes = intdiv($bits, 8);
        if (substr($addr, 0, $bytes) !== substr($net, 0, $bytes)) {
            return false;
        }
        $rem = $bits % 8;
        if ($rem === 0) {
            return true;
        }
        $mask = (0xFF << (8 - $rem)) & 0xFF;

        return (ord($addr[$bytes]) & $mask) === (ord($net[$bytes]) & $mask);
    }

    public static function isV4(string $ip): bool
    {
        return filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4) !== false;
    }

    /** Che email: **@gmail.com */
    public static function maskEmail(string $email): string
    {
        return '**@'.(explode('@', $email)[1] ?? '');
    }
}
