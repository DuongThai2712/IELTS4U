#!/usr/bin/env bash
# Tải cơ sở dữ liệu vị trí theo IP DB-IP Lite (CC BY 4.0) bản tháng hiện tại, nếu chưa có thì lấy tháng trước.
# Giấy phép yêu cầu ghi nguồn "IP Geolocation by DB-IP" (đã đặt ở SCR11). Chạy lại hằng tháng.
set -euo pipefail
OUT_DIR="$(cd "$(dirname "$0")/.." && pwd)/storage/app/geoip"
mkdir -p "$OUT_DIR"
for m in "$(date -u +%Y-%m)" "$(date -u -d "$(date -u +%Y-%m-15) -1 month" +%Y-%m)"; do
  url="https://download.db-ip.com/free/dbip-city-lite-${m}.mmdb.gz"
  if curl -fsSL --retry 3 -o "$OUT_DIR/dbip.mmdb.gz.tmp" "$url"; then
    gunzip -c "$OUT_DIR/dbip.mmdb.gz.tmp" > "$OUT_DIR/dbip-city-lite.mmdb.tmp"
    mv "$OUT_DIR/dbip-city-lite.mmdb.tmp" "$OUT_DIR/dbip-city-lite.mmdb"
    rm -f "$OUT_DIR/dbip.mmdb.gz.tmp"
    echo "Đã tải $url → $OUT_DIR/dbip-city-lite.mmdb"
    exit 0
  fi
done
rm -f "$OUT_DIR/dbip.mmdb.gz.tmp"
echo "Không tải được DB-IP Lite" >&2
exit 1
