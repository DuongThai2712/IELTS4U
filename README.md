# IELTS4U

Nền tảng ôn luyện và thi thử IELTS cùng AI (đồ án IS207). Tài liệu chi tiết ở nhánh `docs`.

## Cấu trúc
| Thư mục | Nội dung |
|---|---|
| `apps/api` | Backend NestJS 12 + Prisma 6 (PostgreSQL) + Redis |
| `apps/web` | Frontend Next.js 15 (App Router), CSS Modules, giao diện theo Figma |
| `infra/docker-compose.yml` | Postgres, Redis, MinIO, Mailpit cho môi trường phát triển |

## Chạy thử
```bash
docker compose -f infra/docker-compose.yml up -d
pnpm install
cp apps/api/.env.example apps/api/.env   # điền khóa JWT, pepper (xem chú thích trong file)
pnpm --filter @ielts4u/api exec prisma migrate deploy
pnpm dev:api     # http://localhost:4000/api/v1
pnpm dev:web     # http://localhost:3000
```
Kiểm thử API: `pnpm --filter @ielts4u/api test` (cần Postgres + Redis, dùng `.env.test`).
