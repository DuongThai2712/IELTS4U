<?php

namespace App\Services;

use App\Support\Ip;
use Illuminate\Support\Facades\Log;
use MaxMind\Db\Reader;
use Throwable;

/**
 * Tra vị trí gần đúng ("Hà Nội, VN") từ IP bằng cơ sở dữ liệu .mmdb cục bộ (DB-IP Lite) —
 * không gửi IP người dùng ra dịch vụ bên ngoài. Không cấu hình GEOIP_DB_PATH thì trả null.
 */
class GeoIpService
{
    private const VI = [
        'Hanoi' => 'Hà Nội', 'Ho Chi Minh City' => 'TP. Hồ Chí Minh', 'Da Nang' => 'Đà Nẵng', 'Haiphong' => 'Hải Phòng', 'Can Tho' => 'Cần Thơ',
        'Bien Hoa' => 'Biên Hòa', 'Qui Nhon' => 'Quy Nhơn', 'Ha Long' => 'Hạ Long', 'Hung Yen' => 'Hưng Yên', 'Buon Ma Thuot' => 'Buôn Ma Thuột',
        'Lang Son' => 'Lạng Sơn', 'Bac Kan' => 'Bắc Kạn', 'Rach Gia' => 'Rạch Giá', 'Tan An' => 'Tân An', 'Viet Tri' => 'Việt Trì', 'Cao Lanh' => 'Cao Lãnh',
        'Hue' => 'Huế', 'Nha Trang' => 'Nha Trang', 'Vinh' => 'Vinh', 'Thai Nguyen' => 'Thái Nguyên', 'Bac Ninh' => 'Bắc Ninh', 'Thu Dau Mot' => 'Thủ Dầu Một',
    ];

    private ?Reader $reader = null;

    private bool $loaded = false;

    private function reader(): ?Reader
    {
        if (! $this->loaded) {
            $this->loaded = true;
            $path = config('ielts.geoip_db_path');
            if ($path) {
                try {
                    $this->reader = new Reader($path);
                } catch (Throwable $e) {
                    Log::warning('Không đọc được GEOIP_DB_PATH: '.$e->getMessage());
                }
            }
        }

        return $this->reader;
    }

    public function lookup(string $ip): ?string
    {
        $r = $this->reader();
        if (! $r) {
            return null;
        }
        try {
            $rec = $r->get(Ip::normalize($ip));
            $country = $rec['country']['iso_code'] ?? null;
            if (! $country) {
                return null;
            }
            $en = $rec['city']['names']['en'] ?? null;
            $city = $rec['city']['names']['vi'] ?? ($en ? (self::VI[$en] ?? $en) : null);

            return $city ? "$city, $country" : $country;
        } catch (Throwable) {
            return null;
        }
    }
}
