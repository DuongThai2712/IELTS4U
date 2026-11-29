import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { Reader, type CityResponse } from 'mmdb-lib';
import { config } from '../config';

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
      const city = (r?.city?.names as Record<string, string> | undefined)?.vi ?? r?.city?.names?.en;
      return city ? `${city}, ${country}` : country;
    } catch {
      return null;
    }
  }
}
