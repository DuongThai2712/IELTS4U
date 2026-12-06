# IELTS4U

Nền tảng ôn luyện và thi thử IELTS cùng AI (đồ án IS207). Tài liệu chi tiết ở nhánh `docs`.

## Cấu trúc
| Thư mục | Nội dung |
|---|---|
| `apps/server` | **Backend PHP — Laravel 12 (MVC)** + MariaDB. Phục vụ API `/api/v1` và giao diện web |
| `apps/web` | Mã nguồn giao diện (React/Next.js, CSS Modules) theo Figma. Được **xuất thành HTML/CSS/JS tĩnh**; Node.js chỉ dùng để build |
| `infra/` | `docker-compose.yml` (MariaDB, MinIO, Mailpit) cho dev; `nginx.conf` mẫu cho môi trường thật |

## Chạy thử
```bash
docker compose -f infra/docker-compose.yml up -d
pnpm install && pnpm build:web      # build giao diện → apps/server/public
cd apps/server && composer install  # xem apps/server/README.md để cấu hình .env
php artisan migrate && php artisan ielts:seed-demo && php artisan serve   # http://localhost:8000
```
Phát triển giao diện có tải lại nóng: `pnpm dev:web` (http://localhost:3000, API chuyển sang Laravel :8000).
