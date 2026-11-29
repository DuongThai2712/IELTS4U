import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { Reader, type CityResponse } from 'mmdb-lib';
import { config } from '../config';

/** DB-IP Lite trả tên tiếng Anh cho các thành phố lớn của Việt Nam — đổi sang tên tiếng Việt như mẫu SCR11 ("Hà Nội, VN"). */
const VI: Record<string, string> = {
  Hanoi: 'Hà Nội', 'Ho Chi Minh City': 'TP. Hồ Chí Minh', 'Da Nang': 'Đà Nẵng', Haiphong: 'Hải Phòng', 'Can Tho': 'Cần Thơ',
  'Bien Hoa': 'Biên Hòa', 'Qui Nhon': 'Quy Nhơn', 'Ha Long': 'Hạ Long', 'Hung Yen': 'Hưng Yên', 'Buon Ma Thuot': 'Buôn Ma Thuột',
  'Lang Son': 'Lạng Sơn', 'Bac Kan': 'Bắc Kạn', 'Rach Gia': 'Rạch Giá', 'Tan An': 'Tân An', 'Viet Tri': 'Việt Trì', 'Cao Lanh': 'Cao Lãnh',
  Hue: 'Huế', 'Nha Trang': 'Nha Trang', Vinh: 'Vinh', 'Thai Nguyen': 'Thái Nguyên', 'Bac Ninh': 'Bắc Ninh', 'Thu Dau Mot': 'Thủ Dầu Một',
};

/**
 * Tra vị trí gần đúng (thành phố, mã quốc gia) từ IP bằng cơ sở dữ liệu .mmdb cục bộ —
 * không gửi IP người dùng ra dịch vụ bên ngoài. Không cấu hình GEOIP_DB_PATH thì trả null.
 */
@Injectable()
export class GeoIpService implements OnModuleInit {
  private readonly log = new Logger(GeoIpService.name);
  private reader: Reader<CityResponse> | null = null;

  onModuleInit() {
    const path = config().GEOIP_DB_PATH;
    if (!path) return;
    try {
      this.reader = new Reader<CityResponse>(readFileSync(path));
    } catch (e) {
      this.log.warn(`Không đọc được GEOIP_DB_PATH: ${(e as Error).message}`);
    }
  }

  /** "Hà Nội, VN" | "VN" | null. */
  lookup(ip: string): string | null {
    if (!this.reader) return null;
    try {
      const r = this.reader.get(ip.replace(/^::ffff:/, ''));
      const country = r?.country?.iso_code;
      if (!country) return null;
      const en = r?.city?.names?.en;
      const city = (r?.city?.names as Record<string, string> | undefined)?.vi ?? (en ? (VI[en] ?? en) : undefined);
      return city ? `${city}, ${country}` : country;
    } catch {
      return null;
    }
  }
}
