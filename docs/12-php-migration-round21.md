# 12 · Chuyển backend sang PHP (Laravel) + vòng 21

Nhánh code: `feature/system-build` — PR [DuongThai2712/IELTS4U#1](https://github.com/DuongThai2712/IELTS4U/pull/1).

| Commit | Nội dung |
|---|---|
| `e5b8940` | Backend PHP: Laravel 12 + MariaDB |
| `17b0ddb` | Gỡ NestJS/PostgreSQL; web xuất tĩnh do Laravel phục vụ |
| `212efc9` | Vòng 21: SCR33, bảng tiêu chí Writing, trình phát từng câu Speaking |

Tiếp nối [`11-build-phase2.md`](11-build-phase2.md).

## 1. Đối chiếu với quy định đồ án (ngày 30/11/2026)

Chủ dự án yêu cầu: kiểm tra bản hiện tại có vi phạm quy định không; vi phạm thì đổi.

| Quy định | Bản cũ | Kết luận | Bản mới |
|---|---|---|---|
| Backend chính: PHP, tách MVC (khuyến khích framework MVC) | NestJS (Node.js) | **Vi phạm** | **Laravel 12** (PHP 8.3), chủ dự án chọn |
| CSDL: MySQL/MariaDB, hoặc hệ khác được GV đồng ý | PostgreSQL 16 | **Vi phạm** (chưa có GV đồng ý) | **MariaDB 10.11** (tương thích MySQL 8) |
| React/Next được dùng nhưng Node.js chỉ là công cụ build / dev server | `next start`: máy chủ Node chạy thật, có proxy API | **Vi phạm** | `next build` xuất **HTML/CSS/JS tĩnh**; Laravel phục vụ. Node chỉ dùng để build và `next dev` |
| Không dùng Node/Python/.NET/Java thay backend PHP | — | — | Không còn mã server nào ngoài PHP |

Redis không phải "backend" nên không vi phạm. Tuy vậy, để gọn cho môi trường sinh viên (XAMPP / máy chủ đơn giản), hàng đợi và bộ đệm chuyển sang bảng trong MariaDB (`QUEUE_CONNECTION=database`, `CACHE_STORE=database`). Có Redis thì chỉ cần đổi hai biến này.

## 2. Kiến trúc mới

```
Trình duyệt ──► nginx / php artisan serve ──► apps/server/public
                 │  tệp tĩnh (_next/, figma/, *.html)  → trả trực tiếp
                 └─ còn lại → Laravel (public/index.php)
                       ├─ /api/v1/*      → routes/api.php → Controller → Service → Model (Eloquent) → MariaDB
                       └─ trang có tham số → WebAppController (trả bản HTML dựng sẵn)
Hàng đợi "ai" (php artisan queue:work) → AiJobsService → Claude Haiku 5.5 (SDK PHP chính thức) / AssemblyAI / Deepgram
Lịch (php artisan schedule:work) → tự nộp khi hết giờ (30 s) · dọn tệp thừa (1 giờ) · xóa cứng bài đã xóa > 30 ngày (1 ngày)
```

### 2.1 Phân lớp MVC (`apps/server`)

| Tầng | Thư mục | Nội dung |
|---|---|---|
| Presentation | `app/Http/Controllers/Api/*` | `AuthController`, `MeController`, `MeAttemptsController`, `AdminUsersController`, `AdminSecurityController`, `UploadsController`, `ExamsController`, `AttemptsController`, `ChatController` |
| Presentation | `app/Http/Middleware/*` | `RequestGuard` (request_id, chặn IP, 300 request/phút/IP), `Authenticate` (JWT + phiên + vai trò tối thiểu), `SecurityHeaders` |
| Presentation | `app/Http/Controllers/WebAppController` | Phục vụ giao diện tĩnh |
| Business | `app/Services/*` | `AuthService`, `SessionService`, `SessionCacheService`, `TokenService`, `PasswordService`, `RateLimitService`, `SettingsService`, `IpBlockService`, `SecurityEventsService`, `MailService`, `CaptchaService`, `GeoIpService`, `StorageService`, `UploadsService` |
| Business | `app/Services/Exams/*` | `AttemptsService`, `ResultsService`, `Scoring` |
| Business | `app/Services/Ai/*` | `ClaudeService`, `SttService`, `AiJobsService`, `Prompts` |
| Data Access | `app/Models/*` | 25 Model Eloquent, mỗi bảng một Model |
| Data Access | `database/migrations` | Toàn bộ lược đồ |
| Khác | `app/Jobs/RunAiJob` | Job hàng đợi |
| Khác | `routes/console.php` | Việc định kỳ |
| Khác | `app/Console/Commands` | `ielts:keys`, `ielts:seed-dev-exam` |

### 2.2 Giữ nguyên hợp đồng API

Mọi endpoint `/api/v1` giữ nguyên đường dẫn, dữ liệu vào/ra và mã lỗi như docs/02, nên **web không phải sửa lời gọi API**. Kiểm chứng: 29 bài kiểm thử cũ (Node) được viết lại thành PHPUnit và đều đạt. Có thêm 3 bài mới, tổng **32/32 đạt**.

### 2.3 Thay đổi kỹ thuật do đổi nền tảng

| Hạng mục | Bản cũ (Node) | Bản PHP | Ghi chú |
|---|---|---|---|
| Ký JWT | `jose` EdDSA | `firebase/php-jwt` EdDSA (Ed25519, libsodium) | Khóa sinh bằng `php artisan ielts:keys` |
| Băm mật khẩu | argon2id + `secret` | argon2id (64 MB, 3 vòng) của HMAC-SHA256(pepper, mật khẩu) | Cùng mức an toàn. CSDL mới nên không phải chuyển mật khẩu cũ |
| Giới hạn tần suất, phiên, ticket | Redis | Cache Laravel (bảng `cache`) | Cửa sổ cố định như cũ |
| Hàng đợi AI | BullMQ | Laravel Queue (bảng `jobs`) | Thử 3 lần, chờ 5 → 10 → 20 giây |
| Nhận dạng loại tệp | `file-type` | Đọc magic bytes tự viết + `finfo` | DOCX: kiểm tra có `word/document.xml` |
| Xóa EXIF ảnh | `sharp` | GD: giải mã rồi mã hóa lại, xoay theo EXIF trước | |
| Đọc chữ DOCX | `mammoth` | ZipArchive đọc `word/document.xml` | |
| Gọi Claude | `@anthropic-ai/sdk` | `anthropic-ai/sdk` (PHP, chính thức) | Đầu ra JSON Schema qua `outputConfig.format`; chat stream bằng `createStream` |
| Xuất Excel | ExcelJS | OpenSpout | Vẫn chặn chèn công thức |
| Vị trí theo IP | `mmdb-lib` | `maxmind-db/reader` | Tệp: `storage/app/geoip/`, script `scripts/geoip-update.sh` |

- Phiên phía server của Laravel bị tắt (`SESSION_DRIVER=array`; bỏ `StartSession` khỏi nhóm `web`). Lý do: hệ thống dùng JWT + refresh token riêng, và bảng `sessions` là của Module 7.

### 2.4 Web xuất tĩnh

- `next.config.ts`:
  - `output: 'export'`, `trailingSlash: true`.
  - Chuyển `/api/v1` sang Laravel (`rewrites`) **chỉ khi `next dev`**.
- `pnpm --filter @ielts4u/web build` sẽ `next build` rồi chép `out/` vào `apps/server/public`. Danh sách mục đã chép được ghi vào `.web-export.json` để lần build sau dọn đúng; các tệp này không đưa vào git.
- **Trang có tham số** (`/thi-thu/{id}`, `/lam-bai/{id}`, `/lich-su/ket-qua/{id}[/{kỹ năng}]`, `/quan-tri/nguoi-dung/{id}`):
  - Mỗi trang chỉ dựng một bản với tham số giữ chỗ `_`.
  - Mã trang đọc id thật từ URL (`lib/route.ts`).
  - `WebAppController` ánh xạ `/thi-thu/ABC/` → `thi-thu/_/index.html`, kể cả gói điều hướng `index.txt`. URL giữ nguyên như cũ.
- Header bảo mật (CSP, X-Frame-Options, …) trước do máy chủ Next gắn, nay do:
  - `SecurityHeaders` của Laravel (phản hồi đi qua PHP);
  - `infra/nginx.conf` (tệp tĩnh).

## 3. Vòng 21 — quyết định và việc đã làm

| # | Câu hỏi (docs/11 §7) | Quyết định | Đã làm |
|---|---|---|---|
| 1 | Hai ô đáp án SCR25 Nghe/Đọc | Được | Giữ |
| 2 | Bảng tiêu chí ở SCR25 Writing | Được | Thêm bảng "Criteria-based assessment" theo 304:891. Task 1 ghi "Task Achievement", Task 2 ghi "Task Response" |
| 3 | Trình phát Speaking | Mỗi câu một trình phát riêng | Mỗi "Câu hỏi n" có thanh phát riêng (kiểu 251:818), bên phải ghi độ dài bản ghi |
| 4 | Vòng thời gian khi không giới hạn | Không vẽ vòng, không hiện thời gian | Ẩn hẳn vòng "Thời gian làm bài" |
| 5 | Bong bóng tin nhắn chat | Được | Giữ |
| 6 | Quét virus / SCR33 | Không cần quét virus; tự dựng SCR33 đồng bộ | Dựng SCR33 theo bản đã duyệt trên Figma (§4) |

## 4. SCR33 · Lịch sử bài thi

Theo Figma:

| Node | Thành phần |
|---|---|
| `2014:390` | SCR33 có nút Xóa |
| `2066:820` | ST06 · trạng thái trống |
| `2014:535` | MD09 · xác nhận xóa |
| `2014:543` | Toast "Đã xóa bài làm khỏi lịch sử" |
| `2038:702` | DD08 · chọn khoảng thời gian |

### 4.1 API (docs/02 mục 5.2)

| Endpoint | Ý nghĩa |
|---|---|
| `GET /me/attempts?skill=&q=&from=&to=&page=` | Bài **đã nộp** của chính mình, 10 bài/trang, mới nhất trước |
| `DELETE /me/attempts/{id}` | Xóa bài khỏi lịch sử |

**`GET /me/attempts`**:
- **Lọc theo kỹ năng**: lấy bài có chứa kỹ năng đó; bài Full Test chứa đủ 4 kỹ năng.
- **Lọc theo ngày**: tính theo giờ Việt Nam.
- **Tìm kiếm**: theo tên đề.
- **`meta.summary`** = `{ total, avg_band, best_band }`, tính trên **toàn bộ** lịch sử, không theo bộ lọc.

**`DELETE /me/attempts/{id}`** — xóa mềm (giả định A06):
- Chỉ xóa được bài của chính mình và đã nộp. Bài của người khác trả 404.
- Bài biến khỏi lịch sử, kết quả (404), tiến độ đề và thống kê ngay lập tức.
- Việc định kỳ hằng ngày (`purgeDeleted`) xử lý bài đã xóa quá 30 ngày:
  - **Xóa cứng**: câu trả lời, bài viết, bản ghi âm, ảnh viết tay (cả tệp lưu trữ), đầu ra và nhận xét của AI.
  - **Giữ lại**: dòng lượt làm và điểm từng kỹ năng, phục vụ thống kê tổng hợp ẩn danh.

### 4.2 Giao diện

- 3 thẻ tổng quan.
- Bộ lọc kỹ năng (Tất cả / Listening / Reading / Writing / Speaking).
- Nút "Thời gian" mở DD08 neo ngay dưới nút.
- Ô tìm tên đề: tự tìm sau khi ngừng gõ 300 ms.
- Mỗi dòng gồm:
  - bìa đề, tên đề tách 2 dòng;
  - huy hiệu kỹ năng L/R/W/S ở vị trí cố định — ô trống nếu bài không có kỹ năng đó, như Figma;
  - ngày và giờ nộp;
  - band Overall;
  - các nút "Xem kết quả", "Làm lại", Xóa (có tooltip "Xóa bài làm").
- "Làm lại" = tạo lượt mới cùng đề / kỹ năng / chế độ (bài Luyện tập giữ thời gian đã chọn). Nếu đang có lượt dở thì mở lượt đó.

### 4.3 Diễn giải — chủ dự án đã duyệt cả 4 ý (vòng 22, 01/12/2026)

1. **DD08**:
   - Bấm 2 ngày để chọn "Từ" và "Đến"; bấm lại đúng ngày "Từ" để bỏ chọn.
   - Bấm "Áp dụng" khi chưa chọn ngày nào thì quay về "Tất cả".
   - Chỉ chọn một ngày thì lọc đúng ngày đó.
   - Khi đã chọn khoảng, nhãn nút ghi "Thời gian: 09/11 – 15/11".
2. **Lọc ra rỗng nhưng đã từng làm bài**: dùng khung ST06 với chữ "Không có bài thi phù hợp / Thử đổi bộ lọc hoặc từ khóa tìm kiếm". ST06 trên Figma chỉ vẽ trường hợp chưa làm bài nào.
3. **Bài đang chấm bằng AI**: cột band hiện "…".
4. **Vị trí toast**: Figma chưa đặt, nên toast nằm giữa đáy màn hình như ST07/ST08.

## 5. Chạy và kiểm thử

Xem `README.md` và `apps/server/README.md`.

- **Kiểm thử**: `php artisan test` cho 32 bài đầu-cuối qua HTTP (CSDL `ielts4u_test`):
  - Module 7: 23 bài.
  - Module 1 + A-IELTS: 9 bài.
  - AI chạy giả lập.
- **Chạy thật**: đã thử toàn bộ luồng trên trình duyệt với `php artisan serve` + `queue:work` + `schedule:work`:
  - đăng nhập; SCR21, SCR22; tạo bài 4 kỹ năng (AI chấm qua hàng đợi);
  - SCR34, SCR25, SCR33 (có xóa); khung chat stream; trang quản trị.

## 6. Việc chủ dự án cần làm (cập nhật)

- **Gửi đề + MP3.**
- **Khóa AI**: thêm biến môi trường `ANTHROPIC_API_KEY` và `ASSEMBLYAI_API_KEY` vào `.env` của `apps/server`; trên môi trường cloud thì thêm vào cài đặt môi trường.
- **Máy chủ thật**: PHP 8.3 (các extension `sodium`, `gd`, `intl`, `zip`, `pdo_mysql`), MariaDB 10.11 / MySQL 8, nginx theo `infra/nginx.conf`. Chạy thường trực `queue:work` và cron `schedule:run`.
