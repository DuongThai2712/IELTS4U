# 09 — Giai đoạn 1: Nền tảng và Module 7 (phía người học) — 29/11/2026

Nhánh code: `feature/system-build`. Kiến trúc đã được chủ dự án chấp thuận ở vòng 17 (`docs/08`, mục E).

## 1. Kiến trúc

| Thành phần | Công nghệ | Ghi chú |
|---|---|---|
| Monorepo | pnpm workspace | `apps/api`, `apps/web` |
| API | NestJS 12, TypeScript strict | Tiền tố `/api/v1`, lỗi theo định dạng `docs/02` mục 1.4 |
| CSDL | PostgreSQL 16 + Prisma 6 | Migration trong `apps/api/prisma/migrations` |
| Phiên, giới hạn tần suất | Redis | Bộ đệm phiên `sess:{sid}` để thu hồi phiên có hiệu lực ngay |
| Web | Next.js 15 App Router, CSS Modules | API đi qua `rewrites` cùng origin để cookie `SameSite=Strict` hoạt động |
| Font | Be Vietnam Pro, Cinzel, Inter, Plus Jakarta Sans (Google Fonts); Sansita One (lưu TTF trong repo vì `next/font/google` chưa có) | Đúng font trên Figma |
| Ảnh/icon | Tải trực tiếp từ Figma vào `apps/web/public/figma` | Ảnh PNG lớn được thu nhỏ về 2× kích thước hiển thị |

## 2. Bảo mật đã cài đặt (đối chiếu `docs/02` mục 1.2, 3, 11)

| Yêu cầu | Cài đặt | Kiểm thử |
|---|---|---|
| Băm mật khẩu Argon2id m=64MB, t=3, p=1 + pepper | `PasswordService` | ✔ |
| Chặn mật khẩu bị lộ (k-anonymity) | HIBP range API, chỉ gửi 5 ký tự SHA-1. Bật/tắt bằng `PWNED_CHECK` | — |
| Access token EdDSA 15 phút, `sid`, `role`, `ver` | `TokenService` (jose) | ✔ |
| Refresh token mờ 256-bit, xoay vòng, phát hiện dùng lại → thu hồi phiên | `AuthService.refresh` (đánh dấu nguyên tử) | ✔ |
| Thu hồi phiên có hiệu lực ngay | Redis `sess:{sid}`; WebSocket sẽ nghe kênh `session.revoked` | ✔ |
| Tối đa 3 thiết bị, thiết bị thứ 4 đá phiên cũ nhất, cùng thiết bị không chiếm thêm chỗ | `SessionService.create` | ✔ |
| Khóa 15 phút sau 5 lần sai theo (tài khoản, IP) | Redis `lf:`/`lock:` | ✔ |
| CAPTCHA theo IP (>20 lần sai/giờ), khi đăng ký ≥3 tài khoản/IP/60 phút | Cloudflare Turnstile, lỗi mạng → không đạt | ✔ (428) |
| Chặn IP 24 giờ khi ≥10 tài khoản/IP/60 phút, gắn cờ tài khoản | `AuthService.register` | — |
| Chống dò email (đăng ký, quên mật khẩu, thời gian phản hồi) | Cùng response; argon2 giả khi không có tài khoản | ✔ |
| Giới hạn tần suất (300/phút/IP toàn cục, login 10/phút, forgot 3/giờ/email…) | `SecurityMiddleware`, `RateLimitService` | ✔ |
| CSRF cho `/auth/refresh`, `/auth/logout` | Double-submit cookie `csrf` + header `X-CSRF-Token` | ✔ |
| Đổi role → token cũ bị từ chối `TOKEN_STALE` | `tokenVersion` | ✔ |
| Moderator chỉ đổi USER ↔ CONTRIBUTOR; không tự đổi role; không hạ Admin cuối | `AdminUsersController.role` (Serializable) | ✔ |
| Chống IDOR | Mọi truy vấn phiên lọc theo `userId` | ✔ |
| Xuất Excel chống chèn công thức | Tiền tố `'` cho ô bắt đầu bằng `= + - @` | — |
| Header bảo mật | Helmet (API), CSP + X-Frame-Options + nosniff (web) | — |
| Che IP khi hiển thị | `113.xx.xx.xx` | ✔ |
| Token trong URL (xác thực email, đặt lại mật khẩu) | Xóa khỏi thanh địa chỉ ngay khi đọc | — |

**Sửa kỹ thuật so với đặc tả:** `docs/02` ghi cookie `__Host-rt` với `Path=/api/v1/auth`. Trình duyệt từ chối tiền tố `__Host-` nếu Path khác `/`, nên đã dùng `__Secure-rt` (production) với đúng Path đó. Tác dụng bảo mật như nhau.

Kết quả: 18 kiểm thử đầu-cuối (node:test, Postgres + Redis thật) đều đạt. Chạy bằng `pnpm --filter @ielts4u/api test`.

## 3. API đã có (Module 7)
`/auth/*` (đăng ký, đổi email, gửi lại, xác thực, đăng nhập, làm mới, đăng xuất, quên/đặt lại mật khẩu) · `/me`, `/me/goals`, `/me/sessions`, `/me/login-history` · `/admin/users` (danh sách, xuất Excel, chi tiết, đổi role, khóa/mở khóa, thu hồi phiên) · `/admin/security/*` (IP tạo nhiều tài khoản, sự kiện bảo mật, chặn IP) · `/admin/settings/security`.

Thay đổi so với `docs/02`: `PUT /me/goals` cho phép `current_level` và `daily_study_minutes` để trống, vì SCR06 không có ô "Thời gian học mỗi ngày" (chỉ SCR10 có).

## 4. Màn hình đã dựng (khớp Figma, đã chụp so sánh)

| Màn | Đường dẫn | Node Figma |
|---|---|---|
| SCR01 Trang khách | `/` | 58:158 |
| SCR47 Về chúng tôi, SCR49 Hỗ trợ | `/ve-chung-toi`, `/ho-tro` | 2056:435, 2056:533 |
| SCR02 Đăng nhập (mặc định, loading, sai mật khẩu, khóa 15:00 đếm ngược, chưa xác thực + gửi lại) | `/dang-nhap` | 60:277, 77:412, 77:328, 89:218, 89:265 |
| SCR03 Đăng ký (mặc định, lỗi từng ô) | `/dang-ky` | 94:467, 102:205 |
| SCR04 Kiểm tra email (mặc định, đếm ngược) | `/dang-ky/kiem-tra-email` | 108:241, 108:268 |
| SCR05 Kết quả xác thực (thành công tự chuyển 3 giây, thất bại) | `/xac-thuc-email` | 108:377, 108:411 |
| SCR06 Mục tiêu học tập (onboarding) | `/thiet-lap-muc-tieu` | 108:431 |
| SCR07 Quên mật khẩu (mặc định, lỗi, đã gửi) | `/quen-mat-khau` | 127:559, 130:700, 127:664 |
| SCR08 Đặt mật khẩu mới (mặc định + độ mạnh, hết hạn) | `/dat-lai-mat-khau` | 130:761, 130:826 |
| Header A + DD09 + nút chatbot | mọi màn người học | 133:856, 2038:610 |
| MD10 Xác nhận đăng xuất | menu tài khoản | 2029:1722 |
| SCR09 Hồ sơ (lưu thành công, lỗi khi lưu) + MD05 | `/tai-khoan/ho-so` | 133:856, 133:1311, 133:1373, 133:1299 |
| SCR10 Mục tiêu học tập + toast | `/tai-khoan/muc-tieu` | 142:1436, 2062:441 |
| SCR11 Bảo mật & thiết bị (3 thiết bị, chỉ 1 thiết bị) + MD01, MD02, MD03 | `/tai-khoan/bao-mat` | 142:1736, 142:1872, 142:1959, 142:1941, 142:1950 |

Overlay đúng cài đặt prototype: căn giữa, không nền mờ, không đóng khi bấm ra ngoài (Esc đóng được, focus giữ trong hộp).

## 5. Chưa làm trong giai đoạn này
- **MD06 Đổi ảnh đại diện**: cần luồng tải tệp chung (`/uploads`, kiểm tra magic bytes, mã hóa lại ảnh, MinIO). Làm cùng giai đoạn 2 vì phần ghi âm Speaking cũng dùng.
- **Khu quản trị M7** (SCR12, SCR13, MD2, SCR39): API đã xong, giao diện làm ở bước kế tiếp.
- **SCR44 Trang chủ** và **Dashboard tiến độ**: phụ thuộc dữ liệu Module 1, 2, 5.
- **EM01, EM02 dạng HTML theo Figma**: hiện là email văn bản đơn giản.
- **Trạng thái ST01–ST08** (404, 500, 403…): chờ chủ dự án duyệt bản nháp.

## 6. Điểm cần chủ dự án quyết (giai đoạn 1)
Xem mục "Câu hỏi" trong báo cáo vòng 18. Danh sách: CAPTCHA không có trên Figma; ô đồng ý điều khoản chưa có trạng thái "chưa chọn"; luồng "Đổi email"; "Gửi lại email" ở SCR05 khi không còn vé đăng ký; màu vạch độ mạnh mật khẩu; viền focus bàn phím; hộp lỗi khi lưu ở SCR10; địa chỉ/vị trí thiết bị (Geo-IP); thông tin liên hệ mẫu ở footer.
