# IELTS4U — Đặc tả danh sách API (v1, bản nháp 1)

- Ngày: 28/11/2026 · Bản nháp 2 (đã cập nhật quyết định vòng 2)
- Căn cứ: `CLAUDE.md` (Hướng dẫn chung IS207), Figma `07CDt4E9v9Rog9ki0p1mU6`, các quyết định của chủ dự án ghi trong `docs/01-figma-vs-instruction-conflicts.md` (mục **E. Quyết định**).
- Phạm vi: hợp đồng HTTP/WebSocket giữa Frontend ↔ Backend, và hợp đồng nội bộ Backend ↔ AI Service. Tài liệu không phụ thuộc ngôn ngữ/framework.
- Ký hiệu **⚠️ GIẢ ĐỊNH**: điểm tôi tự chọn vì chưa có quyết định. Cần chủ dự án xác nhận (tổng hợp ở mục 12).

---

## 0. Mục lục

1. Quy ước chung
2. Vai trò & ma trận phân quyền
3. Module 7 — Xác thực, tài khoản, phiên, phân quyền
4. Module 1 — Đề thi, làm bài, nộp bài
5. Module 5 (phía người học) — Kết quả, lịch sử, dashboard
6. Module 2 — Nội dung đóng góp, kiểm duyệt, thư viện, bài đăng (forum), báo cáo vi phạm
7. Module 2 — Khóa học, bài giảng, video, flashcard
8. Module 5 (phía quản trị) — Báo cáo hệ thống, thống kê đóng góp, nhật ký
9. Module 6 — Bạn bè, nhắn tin, thông báo, realtime
10. AI Assistant (chatbot) & hợp đồng AI Service nội bộ
11. Bảo mật: chính sách & giới hạn tần suất
12. Các điểm còn chờ xác nhận

---

## 1. Quy ước chung

### 1.1 Kiến trúc & định dạng
| Mục | Quy ước |
|---|---|
| Base URL | `https://<host>/api/v1` |
| Định dạng | JSON UTF-8. Tên trường dùng `snake_case`. Thời gian theo ISO-8601 UTC (`2026-10-12T09:30:00Z`); frontend tự đổi sang giờ VN |
| ID | ULID dạng chuỗi (ví dụ `01JD…`), không lộ thứ tự/số lượng bản ghi |
| Mã người dùng công khai | `user_code` (ví dụ `U8K2QF`), dùng để tìm bạn (SCR-17). Không bao giờ để lộ ID nội bộ ở đây |
| Phiên bản | Ghi trong đường dẫn (`/v1`). Thay đổi gây vỡ tương thích thì lên `/v2` |
| Realtime | WebSocket `wss://<host>/api/v1/ws` (mục 9.5). Riêng chatbot AI stream bằng SSE |

### 1.2 Xác thực
- `Authorization: Bearer <access_token>`. Access token là JWT ký bằng **EdDSA/ES256**, sống **15 phút**, chứa `sub`, `sid` (ID phiên), `role`, `ver` (phiên bản quyền).
- Refresh token là chuỗi ngẫu nhiên mờ (opaque) 256-bit, đặt trong cookie `__Host-rt`: `HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth`. Sống **30 ngày** (trượt), **xoay vòng** mỗi lần dùng.
- Mỗi request kiểm tra `sid` còn hiệu lực trong bộ nhớ đệm phiên (Redis). Nhờ đó **thu hồi phiên có hiệu lực ngay**, không phải chờ JWT hết hạn.
- Đổi role → tăng `ver` → mọi access token cũ của người đó bị từ chối với `TOKEN_STALE`. Client gọi refresh để nhận quyền mới.

### 1.3 Phân trang, lọc, sắp xếp
- Danh sách thường: `?page=1&page_size=10` (tối đa 100). Response:
```json
{ "data": [ … ], "meta": { "page": 1, "page_size": 10, "total": 128, "total_pages": 13 } }
```
- Dòng thời gian (tin nhắn, thông báo, nhật ký) dùng con trỏ: `?cursor=<opaque>&limit=30` → `meta.next_cursor`.
- Sắp xếp: `?sort=created_at:desc`. Mỗi endpoint có danh sách trường được phép sắp xếp (whitelist).
- Lọc theo khoảng ngày: `?from=2026-10-01&to=2026-10-31` (theo ngày, giờ VN).

### 1.4 Lỗi
```json
{ "error": { "code": "ACCOUNT_LOCKED", "message": "Bạn đã nhập sai quá 5 lần. Vui lòng thử lại sau!",
             "details": { "retry_after_seconds": 900 }, "request_id": "01JD…" } }
```
| HTTP | Dùng khi |
|---|---|
| 400 `VALIDATION_FAILED` | `details.fields = { "email": "Email không đúng định dạng" }` để hiện lỗi từng ô (SCR03) |
| 401 `UNAUTHENTICATED` / `TOKEN_EXPIRED` / `TOKEN_STALE` / `SESSION_REVOKED` | |
| 403 `FORBIDDEN` / `EMAIL_NOT_VERIFIED` | |
| 404 `NOT_FOUND` | Cũng dùng khi người gọi **không có quyền xem** đối tượng, để không lộ sự tồn tại của nó |
| 409 `CONFLICT` / `INVALID_STATE` | Ví dụ: sửa nội dung đang ở trạng thái "chờ duyệt" |
| 412 `PRECONDITION_FAILED` | Sai `If-Match` (khóa lạc quan, mục 1.5) |
| 413 `PAYLOAD_TOO_LARGE`, 415 `UNSUPPORTED_MEDIA_TYPE` | Tải tệp |
| 423 `ACCOUNT_LOCKED` | Kèm header `Retry-After` |
| 429 `RATE_LIMITED` | Kèm header `Retry-After` |

### 1.5 Idempotency & đồng thời
- Các thao tác tạo/nộp quan trọng (`POST /attempts/{id}/submit`, `POST …/messages`, `POST /friend-requests`) nhận header `Idempotency-Key` (UUID). Gửi lại cùng key trong 24 giờ thì nhận lại đúng kết quả cũ. Phục vụ nút "Gửi lại" ở SCR-20 và chống double-submit.
- Tài nguyên có thể bị nhiều người sửa (nội dung đóng góp, khóa học) trả về `ETag`. Khi `PATCH` phải gửi kèm `If-Match`.

### 1.6 Tải tệp
Mọi tệp đi qua một luồng chung:
1. `POST /uploads` (multipart): gồm `purpose` và `file` → `201 { "upload_id", "status": "scanning" }`.
2. Server kiểm tra **magic bytes** (không tin phần mở rộng hay Content-Type), kích thước, và quét virus. Ảnh được giải mã rồi mã hóa lại để xóa EXIF và payload ẩn.
3. Endpoint nghiệp vụ tham chiếu tệp qua `upload_id`. Tệp không được tham chiếu sau 24 giờ thì tự xóa.

| `purpose` | Định dạng | Tối đa | Nguồn Figma |
|---|---|---|---|
| `avatar` | JPG, PNG | 2 MB | MD06 |
| `handwriting` | JPG, PNG, HEIC | 10 MB/ảnh | SCR22 Wri – viết tay |
| `speaking_answer` | WebM/Opus, OGG, MP3, M4A | 15 MB/câu | SCR22 Speak |
| `contribution_attachment` | PDF, DOCX, MP3, PNG | 20 MB | SCR29/SCR30 |
| `course_media` | MP4, PDF, PNG, JPG, MP3 | ⚠️ GIẢ ĐỊNH 2 GB (video, tải lên theo từng phần) | Quản lý khóa học |

Tải tệp về: server trả **URL ký tạm thời** (sống 5 phút) qua `GET /files/{file_id}/url`. Endpoint này luôn kiểm tra quyền. Không có URL công khai vĩnh viễn, trừ ảnh đại diện và ảnh bìa khóa học.

---

## 2. Vai trò & ma trận phân quyền

| Vai trò | Mã | Mô tả (theo quyết định #4) |
|---|---|---|
| Khách | `GUEST` | Chưa đăng nhập. **Chỉ thấy SCR01** và các màn đăng ký, đăng nhập, quên mật khẩu (vòng 8, E1) |
| Người học | `USER` | Vai trò mặc định sau khi đăng ký |
| Người đóng góp | `CONTRIBUTOR` | **Giống hệt USER, chỉ thêm quyền đăng bài**: tạo, sửa, gửi duyệt, rút, xóa nội dung đóng góp, **kể cả khóa học/bài giảng/video/flashcard (bắt buộc qua duyệt)** |
| Kiểm duyệt viên | `MODERATOR` | Duyệt/từ chối nội dung **của Contributor**, xử lý báo cáo vi phạm, quản lý thư viện, bài đăng, khóa học. Nội dung **do Mod tạo** (đề thi, câu hỏi, bài mẫu, khóa học…) **phải được Admin duyệt** (vòng 3, X3). Đổi role USER ↔ CONTRIBUTOR |
| Quản trị viên | `ADMIN` | Toàn quyền, gồm cấp/thu hồi MODERATOR/ADMIN, cấu hình bảo mật, nhật ký. Nội dung do Admin tạo **có hiệu lực ngay** |

Ký hiệu trong các bảng bên dưới: **G** khách · **U** mọi người đã đăng nhập · **C** Contributor trở lên · **M** Moderator trở lên · **A** chỉ Admin · **Chủ** chỉ chủ sở hữu tài nguyên.

Quy tắc bắt buộc:
- Mọi truy vấn theo ID đều kiểm tra quyền sở hữu hoặc quyền xem ở **tầng dữ liệu** (chống IDOR).
- **Ma trận duyệt (vòng 3, X3):** Contributor tạo → Mod hoặc Admin duyệt · Moderator tạo → **chỉ Admin** duyệt · Admin tạo → không cần duyệt. Không ai duyệt nội dung do chính mình gửi. Server kiểm tra quy tắc này ở `approve/reject` (403 `CANNOT_REVIEW_OWN_LEVEL`).
- Không ai tự đổi role của chính mình. Không được hạ cấp Admin cuối cùng.
- Không có luồng "xin làm Contributor" (quyết định #4). Moderator/Admin đổi role trực tiếp ở SCR13.

---

## 3. Module 7 — Xác thực, tài khoản, phiên, phân quyền

### 3.1 Đăng ký & xác thực email (SCR03, SCR04, SCR05, EM01)
| Method | Path | Quyền | Màn hình | Mô tả |
|---|---|---|---|---|
| POST | `/auth/register` | G | SCR03 | Tạo tài khoản chưa kích hoạt và gửi EM01 (link sống 24 giờ) |
| POST | `/auth/register/change-email` | G | SCR04 "Đổi email" | Đổi email của tài khoản **chưa xác thực** bằng `registration_ticket` |
| POST | `/auth/verify-email/resend` | G | SCR04 đếm ngược, SCR02 "Gửi lại email xác thực" | Gửi lại email. Trả `retry_after_seconds` để hiện đồng hồ đếm ngược |
| POST | `/auth/verify-email` | G | SCR05 | Xác thực bằng `token` → thành công (tự chuyển sau 3 giây) hoặc `TOKEN_INVALID_OR_EXPIRED` |

`POST /auth/register`
```json
// request
{ "full_name": "Nguyễn Văn An", "email": "an@gmail.com", "password": "…", "confirm_password": "…",
  "accept_terms": true, "captcha_token": "…(khi được yêu cầu)" }
// 202 — luôn cùng một response dù email đã tồn tại hay chưa (chống dò email)
{ "registration_ticket": "…(sống 1 giờ, dùng cho đổi email/gửi lại)", "masked_email": "**@gmail.com" }
```
- Kiểm tra dữ liệu (khớp các lỗi ở SCR03): họ tên bắt buộc, tối đa 100 ký tự. Email đúng RFC. Mật khẩu **≥ 8 ký tự, có chữ hoa, chữ thường và số**, đồng thời không nằm trong danh sách mật khẩu bị lộ. `confirm_password` phải trùng. `accept_terms` phải là `true`.
- Email đã tồn tại: vẫn trả 202 và gửi tới hộp thư đó email "Có người vừa dùng email của bạn để đăng ký".
- Giới hạn tạo tài khoản theo IP: xem mục 11.3 (quyết định #5).

### 3.2 Đăng nhập, làm mới, đăng xuất (SCR02)
| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| POST | `/auth/login` | G | Đăng nhập. Áp dụng quy tắc **1 tài khoản = tối đa 3 thiết bị đồng thời** (vòng 3, X1) |
| POST | `/auth/refresh` | cookie | Xoay vòng refresh token và cấp access token mới |
| POST | `/auth/logout` | U | Thu hồi phiên hiện tại |

`POST /auth/login`
```json
// request
{ "email": "an@gmail.com", "password": "…", "captcha_token": null,
  "device": { "fingerprint": "hash-phía-client", "name": "Chrome · Windows" } }
// 200
{ "access_token": "…", "expires_in": 900,
  "user": { "id": "…", "full_name": "…", "role": "USER", "avatar_url": "…", "onboarding_goal_set": false },
  "replaced_session": { "device": "Safari · iPhone", "last_active_at": "…" } }   // hoặc null
```
| Lỗi | Khi nào | Màn hình |
|---|---|---|
| 401 `INVALID_CREDENTIALS` | Sai email hoặc mật khẩu (thông báo chung, không nói sai trường nào) | SCR02 lỗi |
| 403 `EMAIL_NOT_VERIFIED` | **Chỉ trả khi mật khẩu đúng** (chống dò email, mục C06) | SCR02 chưa xác thực |
| 423 `ACCOUNT_LOCKED` + `retry_after_seconds` | Sai 5 lần → khóa 15 phút theo cặp **(tài khoản, IP)** | SCR02 "Thử lại sau: 15:00" |
| 428 `CAPTCHA_REQUIRED` | IP có nhiều lần thất bại hoặc bị đánh dấu nghi ngờ | |

**Quy tắc tối đa 3 thiết bị** (quyết định #5, vòng 2 #3, **sửa ở vòng 3 X1**): mỗi tài khoản có tối đa 3 phiên đồng thời. Khi đăng nhập trên thiết bị thứ 4, server **đá phiên có `last_active_at` cũ nhất**, **không gửi email** (`replaced_session` trong response là phiên bị đá). Thiết bị cũ nhận sự kiện WebSocket `session.revoked` và lỗi 401 `SESSION_REVOKED` với `reason: "NEW_LOGIN"`, frontend đưa về SCR02 kèm thông báo "Tài khoản đã đăng nhập ở thiết bị khác". Server vẫn ghi `security_event` để Admin tra cứu.
- Giới hạn này là cấu hình `max_sessions_per_user = 3` (mục 3.7). Đăng nhập lại trên **cùng thiết bị** (trùng `device.fingerprint`) thay phiên cũ của thiết bị đó, không chiếm thêm chỗ.

`POST /auth/refresh`: nếu phát hiện refresh token **đã dùng rồi bị dùng lại** (dấu hiệu bị đánh cắp) → thu hồi toàn bộ chuỗi phiên, ghi `security_event`, trả 401 `SESSION_REVOKED`.

### 3.3 Quên & đặt lại mật khẩu (SCR07, SCR08, EM02)
| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| POST | `/auth/password/forgot` | G | `{email, captcha_token?}` → **luôn 202** (SCR07 "Nếu email tồn tại…"). Gửi EM02, link sống 30 phút, dùng 1 lần |
| GET | `/auth/password/reset/validate?token=` | G | Kiểm tra link trước khi hiện form → `200` hoặc `410 TOKEN_INVALID_OR_EXPIRED` (SCR08 "Liên kết hết hạn") |
| POST | `/auth/password/reset` | G | `{token, new_password, confirm_password}` → đổi mật khẩu, **thu hồi mọi phiên**, gửi email thông báo |

Giới hạn tần suất `forgot`: 3 lần/email/giờ và 10 lần/IP/giờ → 429 kèm thông báo "Bạn đã yêu cầu quá nhiều lần. Vui lòng thử lại sau!" (đề xuất sửa câu chữ ở mục B08).

### 3.4 Hồ sơ cá nhân (SCR09, MD05, MD06)
| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/me` | U | Hồ sơ đầy đủ của tôi |
| PATCH | `/me` | U | `{display_name, birth_date?, bio (≤160)}`. Email chỉ đọc. Lỗi → SCR09 "Không thể lưu thay đổi…" |
| PUT | `/me/avatar` | U | `{upload_id, crop: {x, y, size}}`. Server cắt vuông và tạo các kích thước 64/128/256 |
| DELETE | `/me/avatar` | U | Về ảnh mặc định |

MD05 "Thay đổi chưa lưu" xử lý ở frontend, không cần API.

### 3.5 Mục tiêu học tập (SCR06 onboarding, SCR10)
| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/me/goals` | U | |
| PUT | `/me/goals` | U | Tạo hoặc cập nhật. SCR06 "Bỏ qua, thiết lập sau" thì không gọi |

```json
{ "target_band": "7.0",                 // enum: 5.0|5.5|6.0|6.5|7.0|7.5|8.0+
  "exam_date": "2027-03-15",            // tùy chọn, phải ≥ hôm nay
  "current_level": "B1",                // ⚠️ GIẢ ĐỊNH danh sách "Chọn mức": A2|B1|B2|C1|UNKNOWN
  "priority_skills": ["WRITING","SPEAKING"],
  "daily_study_minutes": 30,            // 15|30|60|90 (90 nghĩa là 90+)
  "reminder": { "enabled": true, "time": "20:00", "timezone": "Asia/Ho_Chi_Minh" } }
```
Nhắc ôn tập: server tạo lịch gửi thông báo trong ứng dụng (và email, ⚠️ GIẢ ĐỊNH) vào giờ đã chọn.

### 3.6 Phiên & thiết bị của tôi (SCR11, MD01–MD03)
| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/me/sessions` | U | Danh sách phiên: thiết bị, trình duyệt, vị trí ước lượng, **IP đã che** (`113.xx.xx.xx`), `last_active_at`, `is_current` |
| DELETE | `/me/sessions/{session_id}` | U (Chủ) | MD02 – đăng xuất 1 thiết bị |
| DELETE | `/me/sessions?scope=others` | U | MD01 – đăng xuất tất cả thiết bị khác |
| GET | `/me/login-history?limit=20` | U | Lịch sử đăng nhập gần đây (gồm cả phiên đã bị đá). **SCR11 giữ dạng danh sách tối đa 3 thiết bị đang đăng nhập** (vòng 3, X1 chọn phương án b). Frame `142:1872` dùng khi chỉ còn 1 thiết bị |

### 3.7 Quản trị người dùng, role & bảo mật (SCR12, SCR13, MD2)
| Method | Path | Quyền | Màn hình | Mô tả |
|---|---|---|---|---|
| GET | `/admin/users?q=&role=&sort=created_at:desc&page=` | M | SCR12 | Danh sách người dùng + `meta.counts_by_role` {USER, CONTRIBUTOR, MODERATOR, ADMIN, total} |
| GET | `/admin/users/export?format=xlsx&…(cùng bộ lọc)` | A | SCR12 "Xuất danh sách" | Xuất Excel. Ghi nhật ký `EXPORT` |
| GET | `/admin/users/{id}` | M | SCR13 | Chi tiết: email, ngày tạo, số nội dung đã đóng góp, role, hoạt động gần nhất |
| PATCH | `/admin/users/{id}/role` | M/A | MD2 | `{role, reason?}`. Moderator chỉ đổi USER↔CONTRIBUTOR. Admin đổi được mọi role. Sinh thông báo NT-06 và tăng `ver` của token |
| POST | `/admin/users/{id}/lock` | A | — (chưa có UI) | `{reason, until?}` khóa tài khoản và thu hồi mọi phiên |
| POST | `/admin/users/{id}/unlock` | A | — | |
| DELETE | `/admin/users/{id}/sessions` | A | — | Buộc đăng xuất mọi phiên của người dùng |
| GET | `/admin/security/ip-signups?window=1h&min_accounts=3` | A | — | **Phát hiện nhiều tài khoản tạo từ 1 IP** (quyết định #5): IP, số tài khoản, danh sách tài khoản, thời gian |
| GET | `/admin/security/events?type=&from=&to=` | A | — | Sự kiện bảo mật: dùng lại refresh token, khóa đăng nhập, IP bị chặn, CAPTCHA… |
| POST | `/admin/security/ip-blocks` | A | — | `{cidr, reason, expires_at}` chặn IP hoặc dải IP |
| DELETE | `/admin/security/ip-blocks/{id}` | A | — | Gỡ chặn |
| GET / PUT | `/admin/settings/security` | A | "Cài đặt" (chưa có màn) | `{max_sessions_per_user: 3, login_max_failures: 5, login_lock_minutes: 15, signup_per_ip: {window_minutes: 60, captcha_after: 3, block_after: 10}}` |

> Các API bảo mật dành cho Admin ở trên **chưa có giao diện trong Figma**. Chúng vẫn bắt buộc phải có để đáp ứng yêu cầu bảo mật của hướng dẫn (mục 12, R5).

---

## 4. Module 1 — Đề thi, làm bài, nộp bài

### 4.1 Mô hình dữ liệu đề thi (ảnh hưởng mọi API bên dưới)
```
Exam (CAMBRIDGE IELTS 18 – Test 1, nguồn: CAMBRIDGE_IELTS|CAMBRIDGE_PRACTICE_PLUS|IELTS_TRAINER|ACTUAL_TEST)
 └─ Section × 4 (LISTENING | READING | WRITING | SPEAKING), mỗi kỹ năng có thời lượng chuẩn: 32/60/60/13 phút
     └─ Part (Listening 4 part · Reading 3 passage · Writing 2 task · Speaking 3 part)
         ├─ stimulus: audio | passage | đề bài + ảnh biểu đồ | cue card Part 2 ("Những điểm gợi ý để nói")
         └─ QuestionGroup ("Phần yêu cầu đề bài": QUESTION 1–10)
             └─ Question {number, type, prompt, options?, answer_key (KHÔNG BAO GIỜ gửi cho học viên trước khi nộp)}
```
Các loại câu hỏi L/R: `MCQ_SINGLE`, `MCQ_MULTI`, `TFNG`, `YNNG`, `MATCHING`, `MATCHING_HEADINGS`, `FORM_COMPLETION`, `SENTENCE_COMPLETION`, `SHORT_ANSWER`, `LABELLING`. Đáp án điền từ cho phép nhiều biến thể, không phân biệt hoa/thường, có giới hạn số từ.

### 4.2 Danh sách & chi tiết đề (SCR21, SCR22 tổng quan, DD01–DD03)
| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/exams?q=&source=&status=&sort=&page=` | U | `status` là trạng thái riêng của người đang đăng nhập: `NOT_STARTED` \| `IN_PROGRESS` \| `COMPLETED` (DD02). `sort`: `newest`\|`oldest`\|`title_asc`\|`title_desc` (DD03). Mỗi đề trả số câu/task/part của từng kỹ năng |
| GET | `/exams/{id}` | U | Tiêu đề, `rating_avg`, `rating_count`, `published_at`, `attempt_count`, các kỹ năng (số part, số câu, thời lượng) và `my_progress_percent` |
| PUT | `/exams/{id}/reviews/me` | U | `{stars: 1..5, comment?: ≤ 1000}` – màn nháp **SCR37b** (mở từ nút "★ Đánh giá đề thi" ở SCR34). Chỉ người đã nộp ít nhất 1 bài của đề mới được chấm. Mỗi người 1 đánh giá, sửa được |
| GET | `/exams/{id}/reviews?page=` | U | Danh sách đánh giá công khai của đề |

**Khách không xem được gì ngoài SCR01** (vòng 8, E1). Mọi API nội dung trả `401 UNAUTHENTICATED` khi không có token; frontend chuyển về SCR01.

### 4.3 Bắt đầu một lượt làm bài (Chọn chế độ, MD04, Hướng dẫn)
`POST /attempts` (U)
```json
{ "exam_id": "…",
  "mode": "PRACTICE",                 // PRACTICE | SIMULATION (từng kỹ năng, đủ part, đúng giờ) | FULL_TEST (4 kỹ năng ~3 giờ, MD04)
  "skill": "LISTENING",               // bỏ trống khi FULL_TEST
  "part_ids": ["…","…"],              // PRACTICE: chọn part/task (Full parts hoặc từng Part)
  "time_limit_minutes": 32,           // PRACTICE: null = "No limit" | các giá trị trong DD04/DD05/DD06; SIMULATION/FULL_TEST: server áp thời lượng chuẩn, bỏ qua giá trị client gửi
  "source": { "type": "RECOMMENDATION", "id": "…" } }   // tùy chọn, khi bắt đầu từ "Gợi ý luyện tập"
```
`201` trả về:
```json
{ "attempt_id": "…", "status": "IN_PROGRESS", "started_at": "…",
  "deadline_at": "…|null",            // đồng hồ do SERVER quyết; client chỉ hiển thị "32 minutes remaining"
  "sections": [ { "skill": "LISTENING", "parts": [ … đề KHÔNG kèm đáp án … ],
                  "audio": { "file_url": "…(URL ký)", "single_play": true } } ] }
```
- Mỗi người chỉ có **1 lượt `IN_PROGRESS` cho mỗi (đề, kỹ năng, chế độ)**. Nếu đã có thì trả `409 ATTEMPT_IN_PROGRESS` kèm `attempt_id`, để frontend hỏi người dùng "Tiếp tục" hay "Làm lại".
- SIMULATION/FULL_TEST: Listening phát audio 1 lần, không tua (giống Inspera).

### 4.4 Trong khi làm bài (SCR22 Lis/Read/Wri/Speak)
| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/attempts/{id}` | Chủ | Nạp lại bài đang làm (tiếp tục sau khi tải lại trang hoặc mất mạng). Gồm câu trả lời đã lưu và thời gian còn lại |
| PATCH | `/attempts/{id}/answers` | Chủ | **Tự lưu** (client gửi 10 giây/lần hoặc khi rời ô). Body: `{answers: [{question_id, value}], writing: [{task_id, text}], client_seq}`. `client_seq` tăng dần, server bỏ bản cũ hơn. Sau `deadline_at` → `409 ATTEMPT_CLOSED` |
| POST | `/attempts/{id}/sections/{skill}/finish` | Chủ | FULL_TEST: khóa kỹ năng hiện tại, chuyển sang kỹ năng tiếp theo |
| POST | `/attempts/{id}/writing/{task_id}/handwriting` | Chủ | `{upload_ids: [...]}` (tối đa 4 ảnh/task ⚠️ GIẢ ĐỊNH) → tạo job **OCR** → `202 {ocr_job_id}` |
| GET | `/attempts/{id}/writing/{task_id}/handwriting` | Chủ | `{status: PENDING\|DONE\|FAILED, text, confidence}`. Khi `DONE`, frontend đưa văn bản vào ô soạn thảo để người học **xem và sửa trước khi nộp** (⚠️ GIẢ ĐỊNH C04). Bản nộp chấm theo văn bản cuối cùng; ảnh gốc được lưu cùng bài làm |
| PUT | `/attempts/{id}/speaking/{question_id}/recording` | Chủ | `{upload_id, duration_ms}`. **Chế độ `RECORDED` (mặc định): câu hỏi ghi sẵn hiện trên màn hình, thí sinh ghi âm từng câu** (quyết định #8). Ghi lại đè bản cũ cho tới khi nộp. Đây là **chế độ Speaking duy nhất** (vòng 9: bỏ Speaking trực tiếp với Examiner) |
| POST | `/attempts/{id}/submit` | Chủ | MD05 → MD06. Cần `Idempotency-Key`. `202 {status: "GRADING" \| "GRADED"}` |
| DELETE | `/attempts/{id}` | Chủ | Hủy lượt đang làm (chỉ khi `IN_PROGRESS`) |

**Speaking trực tiếp với Examiner: ĐÃ BỎ (vòng 9).** Không có `speaking_mode`, không có vai trò Examiner, không có API đặt lịch hay phòng gọi. Speaking luôn là câu hỏi ghi sẵn + ghi âm + AI chấm (AI_STT → AI_GRADE_SPEAKING).

Bước kiểm tra tai nghe/micro và phòng chờ (SCR22 Speak – Default) chạy hoàn toàn ở client. Thời gian chuẩn bị và trả lời của từng câu lấy từ `parts[].timing` (Part 2: 1 phút chuẩn bị, 2 phút nói).

Khi hết giờ: một job của server **tự nộp** bài với câu trả lời đã lưu gần nhất (`submitted_by: "TIMER"`).

### 4.5 Chấm bài
- Listening/Reading: chấm đồng bộ khi nộp (so với `answer_key`, quy đổi số câu đúng /40 sang band theo bảng chuẩn).
- Writing: job bất đồng bộ `AI_GRADE_WRITING` chấm theo 4 tiêu chí: Task Achievement/Response, Coherence & Cohesion, Lexical Resource, Grammatical Range & Accuracy.
- Speaking: job `AI_STT` (chuyển giọng nói thành văn bản) rồi `AI_GRADE_SPEAKING` chấm theo Fluency & Coherence, Lexical Resource, Grammatical Range & Accuracy, Pronunciation.
- Trạng thái bài: `GRADING` → `GRADED` \| `AI_FAILED` (SCR27: Đã chấm / Đang xử lý / Lỗi chấm AI). Job tự thử lại 3 lần (chờ tăng dần). Vẫn lỗi thì chuyển `AI_FAILED`, Admin/Mod có thể bấm chấm lại (mục 5.4). ⚠️ GIẢ ĐỊNH C03.
- Chấm xong → thông báo trong ứng dụng và sự kiện WebSocket `attempt.graded`.

---

## 5. Module 5 (người học) — Kết quả, lịch sử, dashboard

### 5.1 Kết quả bài làm (SCR34, SCR25 các biến thể)
| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/attempts/{id}/result` | Chủ, M | Kết quả tổng và chi tiết từng kỹ năng (cấu trúc bên dưới) |
| GET | `/attempts/{id}/result.pdf` | Chủ, M | SCR34 "Xem báo cáo chi tiết (PDF)". Sinh bất đồng bộ, lần đầu có thể trả `202` rồi tải sau |
| GET | `/attempts/{id}/speaking/{question_id}/recording` | Chủ, M | URL ký để nghe lại bản ghi âm (SCR25 Speak) |

```json
{ "attempt_id": "…", "exam": { "title": "CAMBRIDGE IELTS 18 - Test 1", … }, "mode": "FULL_TEST",
  "submitted_at": "…", "duration_seconds": 6156, "overall_band": 7.0, "status": "GRADED",
  "skills": {
    "LISTENING": { "band": 7.0, "correct": 30, "total": 40,
                   "parts": [ { "title": "Part 1: Question 1-10",
                                "questions": [ { "number": 1, "your_answer": "…", "correct_answer": "…", "is_correct": true } ] } ] },
    "READING":   { … như trên … },
    "WRITING":   { "band": 7.0, "tasks": [ { "task": 1, "band": 7.0, "text": "BÀI VIẾT VỪA NỘP", "source": "TYPED|OCR",
                   "criteria": { "task_response": 6.5, "coherence_cohesion": 7.0, "lexical_resource": 7.5, "grammar": 7.0 },
                   "comment": { "strengths": ["…"], "improvements": ["…"] },
                   "practice_suggestions": ["…"] } ] },
    "SPEAKING":  { "band": 7.0, "parts": [ { "part": 1, "band": 7.0,
                   "questions": [ { "prompt": "Câu hỏi 1", "duration_ms": 10000, "transcript": "…", "recording_file_id": "…" } ] } ],
                   "criteria": { "fluency_coherence": 7.0, "lexical_resource": 7.0, "grammar": 7.0, "pronunciation": 7.0 },
                   "comment": { … } } } }
```
Bài chỉ có 1 kỹ năng thì `skills` chỉ chứa kỹ năng đó (ghi chú trong SCR34).

### 5.2 Lịch sử bài thi (SCR33)
| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/me/attempts?time_range=&skill=&q=&page=` | U | Danh sách bài đã nộp: đề, các kỹ năng (L/R/W/S), thời điểm, band Overall. `meta.summary = {total, avg_band, best_band}`. `time_range` = `all` hoặc `from`/`to` (Frame 246: chọn lịch) |
| DELETE | `/me/attempts/{id}` | Chủ | **Xóa bài thi & dữ liệu học** (hướng dẫn, mục Xóa). ⚠️ GIẢ ĐỊNH A06: xóa mềm. Bài biến khỏi lịch sử và dashboard ngay. Bản ghi âm, ảnh, văn bản bị xóa cứng sau 30 ngày. Thống kê tổng hợp ẩn danh vẫn giữ. Figma: nút Xóa ở SCR33 `2014:390` + MD09 `2014:535` + toast `2014:543` (đã duyệt 29/11/2026) |
| DELETE | `/me/learning-data` | U | ⚠️ GIẢ ĐỊNH: xóa toàn bộ dữ liệu học (bài làm, tiến độ khóa học, flashcard). Yêu cầu nhập lại mật khẩu: `{password}` |

"Làm lại" = `POST /attempts` với cùng `exam_id`, `skill`, `mode`.

### 5.3 Dashboard tiến độ & phân tích năng lực (SCR24, DD06, DD07)
| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/me/dashboard?skill=ALL&range=30d` | U | Một response cho cả màn hình. `range` ∈ `7d`\|`30d`\|`90d`. Chưa có dữ liệu → các trường `null` (SCR24 Trống) |
| GET | `/me/recommendations` | U | "Gợi ý luyện tập": `[{id, skill, task_type, topic, title, reason}]` |

```json
{ "summary": { "total_attempts": 24, "total_delta_vs_prev_month": 2,
               "avg_band": 6.8, "avg_delta": 0.3, "best_band": 8.0, "best_delta": 0.5 },
  "progress_series": [ { "date": "2026-11-24", "band": 6.5 } ],
  "by_skill": { "LISTENING": 7.0, "READING": 6.5, "WRITING": 6.0, "SPEAKING": 6.5, "OVERALL": 6.5 },
  "analysis": { "strengths": ["…"], "improvements": ["Luyện paraphrase câu", "Luyện phát triển đoạn văn"] },
  "goal": { "target_band": "7.0", "progress_percent": 70 } }
```
Cách tính `progress_percent` (⚠️ GIẢ ĐỊNH): $\min\left(100,\ \dfrac{\bar{b}_{30d} - b_0}{b_{target} - b_0}\times 100\right)$. Trong đó $b_0$ là band của bài đầu tiên, $\bar{b}_{30d}$ là band trung bình 30 ngày gần nhất.

### 5.4 Quản trị bài thi đã nộp (SCR27)
| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/admin/attempts?q=&status=&skill=&from=&to=&page=` | M | `q` tìm theo mã bài hoặc người dùng. `meta.counts = {all, GRADED, GRADING, AI_FAILED}` (1516/1493/9/14) |
| GET | `/admin/attempts/{id}` | M | Giống `/attempts/{id}/result`, thêm thông tin người làm và nhật ký job AI |
| POST | `/admin/attempts/{id}/regrade` | M | Đưa lại vào hàng đợi chấm AI |
| PATCH | `/admin/attempts/{id}/scores` | M | ⚠️ GIẢ ĐỊNH C03: chấm hoặc sửa điểm thủ công `{skill, band, criteria, comment, reason}`. Ghi nhật ký |
| DELETE | `/admin/attempts/{id}` | A | Xóa bài làm. Ghi nhật ký |

---

## 6. Module 2 — Nội dung đóng góp, kiểm duyệt, thư viện, bài đăng, báo cáo vi phạm

### 6.1 Vòng đời nội dung ("tài liệu")
Loại (`type`): `EXAM` (Đề thi) · `QUESTION` (Câu hỏi) · `SAMPLE_ANSWER` (Bài mẫu) · `POST` (Bài đăng = **Forum**, quyết định #2) · `COURSE` (Khóa học của Contributor, mục 7).

```
DRAFT ──submit──▶ PENDING ──approve──▶ APPROVED ──(publish_at tới)──▶ hiển thị
  ▲   ◀─withdraw──┘   │                   │  ▲
  │                  reject                │  └─ restore (M)
  └──edit/submit── REJECTED                └─ remove (M: "Gỡ" / "Đã ẩn") ─▶ REMOVED
DELETE: Chủ xóa khi DRAFT/REJECTED; APPROVED → SCR31 xác nhận mạnh → REMOVED + xóa khỏi thư viện
```
- Đúng 5 trạng thái theo hướng dẫn: `DRAFT` · `PENDING` · `APPROVED` · `REJECTED` · `REMOVED`. ⚠️ GIẢ ĐỊNH A07: "Đã ẩn" ở thư viện = `REMOVED`. "Đã lên lịch" **không phải trạng thái riêng** mà là `APPROVED` có `publish_at` ở tương lai.
- Sửa nội dung `APPROVED`: tạo **bản sửa đổi (revision)** mới ở trạng thái `DRAFT`. Bản đang hiển thị giữ nguyên cho tới khi revision được duyệt. Nhờ vậy học viên không bao giờ thấy nội dung chưa qua kiểm duyệt.
- "Rút" (`withdraw`) = đưa `PENDING` về `DRAFT`.
- Xóa nội dung đề đã có người làm: **lịch sử làm bài của người học vẫn được giữ** (SCR31). Bài làm lưu ảnh chụp (snapshot) của đề tại thời điểm làm.

### 6.2 Contributor — "Đóng góp của tôi", SCR29, SCR30, SCR31
| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/me/contributions?q=&status=&type=&page=` | C | `meta.counts = {DRAFT: 3, PENDING: 2, REJECTED: 4, APPROVED: …}` và `meta.latest_rejection` (banner "1 tài liệu mới bị từ chối… Sửa ngay") |
| POST | `/contributions` | C | Tạo bản nháp (body bên dưới) |
| GET | `/contributions/{id}` | Chủ, M | Gồm `timeline` (Tạo nháp → Gửi duyệt → Bị từ chối · người duyệt · lý do) |
| PATCH | `/contributions/{id}` | Chủ | Chỉ khi `DRAFT`/`REJECTED`. Cần `If-Match` |
| POST | `/contributions/{id}/submit` | Chủ | "Gửi duyệt" / "Gửi duyệt lại". Bắt buộc `copyright_confirmed = true` |
| POST | `/contributions/{id}/withdraw` | Chủ | Rút về nháp (`PENDING → DRAFT`). UI: nút **"Rút về nháp"** trên dòng "Chờ duyệt" ở Đóng góp của tôi → MD13 xác nhận (vòng 3, X6). Nội dung đang bị Mod khóa mềm vẫn rút được; người duyệt nhận 409 khi bấm duyệt |
| POST | `/contributions/{id}/revisions` | Chủ | Tạo bản sửa của nội dung đã duyệt |
| DELETE | `/contributions/{id}` | Chủ, M | DRAFT/REJECTED: xóa. APPROVED: bắt buộc body `{"confirm_unpublish": true}` (checkbox SCR31) → `REMOVED` |

`POST /contributions`
```json
{ "type": "EXAM", "title": "Đề Reading Cambridge 18 - Test 2",            // ≤ 120 ký tự
  "skills": ["READING"], "description": "…",
  "attachment_upload_ids": ["…"],                                        // PDF, DOCX, MP3, PNG ≤ 20 MB
  "reviewer_notes": "Đáp án và giải thích…",                             // chỉ người duyệt thấy
  "structured_content": null,                                            // tùy chọn: đề có cấu trúc (mục 4.1), xem 6.3
  "copyright_confirmed": true }
```

### 6.3 Chuyển tệp thành đề có cấu trúc (quyết định #3: cả 3 cách)
| Cách | API |
|---|---|
| (1) Contributor nhập form có cấu trúc ngay từ đầu | `structured_content` trong `POST/PATCH /contributions` |
| (2) AI đọc tệp rồi phân giải | `POST /mod/contributions/{id}/ai-parse` (M) hoặc `POST /contributions/{id}/ai-parse` (Chủ) → job `AI_PARSE_EXAM` → `GET /contributions/{id}/ai-parse` trả bản nháp `structured_content` kèm độ tin cậy từng câu. **Kết quả AI luôn phải được người xem lại**, không bao giờ tự xuất bản |
| (3) Moderator nhập hoặc sửa tay | `PUT /mod/contributions/{id}/structured-content` (M) |

Kiểm tra trước khi duyệt `EXAM`/`QUESTION`: mọi câu đều phải có `answer_key`, số câu đúng chuẩn (L/R = 40), Listening phải có audio. Thiếu → `409 STRUCTURE_INCOMPLETE`.
> Figma chưa có màn **trình soạn đề có cấu trúc** cho cách (1) và (3). Xem mục 12, R3.

### 6.4 Kiểm duyệt — SCR-14, SCR-15, SCR32 (duyệt / từ chối)
| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/mod/review-queue?type=&contributor_id=&from=&to=&sort=&page=` | M | Hàng chờ (`PENDING`). `meta.counts_by_type = {all, EXAM, QUESTION, SAMPLE_ANSWER, POST, COURSE}` |
| GET | `/mod/review-queue/{id}` | M | SCR-15: bản xem trước "hiển thị đúng như người học sẽ thấy", người đóng góp, ngày gửi, lịch sử duyệt, tệp, `reviewer_notes` |
| POST | `/mod/contributions/{id}/approve` | M | `{publish_at: null \| "2026-12-01T01:00:00Z", note_to_contributor?}` (SCR32 "Hiển thị ngay / Lên lịch hiển thị"). Sinh NT-04 |
| POST | `/mod/contributions/{id}/reject` | M | `{reason_code, comment}` (SCR32). Sinh NT-05 |

- **Phạm vi hàng chờ (vòng 3, X3):** Moderator chỉ thấy nội dung của Contributor. Admin thấy cả nội dung của Contributor và của Moderator (`meta.counts_by_author_role`). Gọi `approve/reject` sai phạm vi → 403 `CANNOT_REVIEW_OWN_LEVEL`.
- `reason_code` ∈ `WRONG_ANSWER` \| `COPYRIGHT` \| `INAPPROPRIATE` \| `LOW_QUALITY` \| `DUPLICATE` \| `OTHER`. Đây là hợp của MD-03 và SCR32.
- `comment` bắt buộc, dài 10–500 ký tự (gộp quy tắc của hai modal, mục B05).
- Xử lý tranh chấp: hai Moderator cùng duyệt một nội dung → người sau nhận `409 INVALID_STATE`. Nội dung đang có người mở xem được "khóa mềm" 10 phút (`GET` trả `locked_by`).

### 6.5 Thư viện nội dung (SCR: Thư viện nội dung `362:5240`)
| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/mod/library?q=&type=&status=VISIBLE\|REMOVED&tag=&page=` | M | Danh sách: người đóng góp, ngày duyệt, **lượt dùng**, trạng thái. `meta.total` (346) |
| POST | `/mod/library/{id}/remove` | M | `{reason}` → `REMOVED` ("Đã ẩn") |
| POST | `/mod/library/{id}/restore` | M | Hiển thị lại |
| GET / POST / PATCH / DELETE | `/mod/tags`, `/mod/tags/{id}` | M | Quản lý **Nhãn** (menu "Nhãn") |
| PUT | `/mod/library/{id}/tags` | M | `{tag_ids: [...]}` |

### 6.6 Bài đăng / Forum (SCR: Bài đăng `364:6249`)
Bài đăng có hai nguồn: Moderator/Admin soạn trực tiếp (không cần duyệt), hoặc Contributor gửi `type=POST` qua luồng 6.2 (phải duyệt).

| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/posts?category=&q=&page=` | U | Danh sách công khai (bài ghim đứng đầu). `category` ∈ `ANNOUNCEMENT` (Thông báo) \| `TIP` (Mẹo học) \| `NEWS` (Tin tức) \| `DISCUSSION` (Thảo luận, bài của Contributor – đã xác nhận vòng 4, X9) |
| GET | `/posts/{id}` | U | Chi tiết |
| GET | `/mod/posts?status=DRAFT\|SCHEDULED\|PUBLISHED&category=&q=` | M | `meta.counts = {all: 14, DRAFT: 3, SCHEDULED: 2, PUBLISHED: 9}` |
| POST | `/mod/posts` | M | "Soạn bài đăng": `{title, category, body_markdown, cover_upload_id?, publish_at?, pinned}` |
| PATCH | `/mod/posts/{id}` | M | |
| POST | `/mod/posts/{id}/pin` · `/unpin` | M | Ghim / bỏ ghim |
| DELETE | `/mod/posts/{id}` | M | → `REMOVED` |

**Bình luận / trả lời** (vòng 2 #2: có). Lồng tối đa 2 cấp: bình luận → trả lời.
| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/posts/{id}/comments?sort=newest\|top&cursor=` | U | Bình luận cấp 1, mỗi bình luận kèm 3 trả lời đầu và `reply_count` |
| GET | `/comments/{id}/replies?cursor=` | U | Các trả lời còn lại |
| POST | `/posts/{id}/comments` | U | `{body (≤ 2000), parent_id?}`. Hiển thị ngay, không cần duyệt trước, kiểm duyệt sau qua báo cáo vi phạm (`target_type=COMMENT`). Sinh thông báo `POST_REPLY` cho tác giả |
| PATCH | `/comments/{id}` | Người viết | Sửa trong 15 phút đầu, hiện nhãn "đã chỉnh sửa" |
| DELETE | `/comments/{id}` | Người viết, M | Xóa mềm, hiện "Bình luận đã bị xóa" |
| PUT / DELETE | `/posts/{id}/like`, `/comments/{id}/like` | U | Thích / bỏ thích |
| POST | `/mod/posts/{id}/lock-comments` | M | Khóa bình luận của bài |

Giới hạn: 10 bình luận/phút/người dùng. Nội dung Markdown được **lọc HTML theo danh sách trắng** ở server (chống XSS).
> Figma chưa có màn danh sách/chi tiết bài đăng và bình luận phía người học (xem mục 12).

### 6.7 Báo cáo vi phạm (SCR: Báo cáo vi phạm `366:6785`, menu "Báo cáo" ở SCR-16)
| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| POST | `/reports` | U | `{target_type: CONTENT\|POST\|COMMENT\|USER\|MESSAGE, target_id, reason_code: WRONG_ANSWER\|COPYRIGHT\|SPAM_HARASSMENT\|HARD_TO_UNDERSTAND\|OTHER, detail?}`. Mỗi người báo cáo mỗi đối tượng 1 lần |
| GET | `/mod/reports?status=OPEN\|RESOLVED\|DISMISSED&q=&page=` | M | **Gom theo đối tượng bị báo cáo**: lý do chính, số báo cáo, báo cáo đầu, người đăng |
| GET | `/mod/reports/targets/{target_type}/{target_id}` | M | "Chi tiết báo cáo": số báo cáo theo từng lý do, báo cáo gần nhất, link mở nội dung |
| POST | `/mod/reports/targets/{target_type}/{target_id}/resolve` | M | `{action: DISMISS \| WARN_AUTHOR \| REMOVE_CONTENT, note}` ("Bỏ qua báo cáo" / "Cảnh báo người đăng" / "Gỡ nội dung") |

Báo cáo tin nhắn: Moderator **chỉ xem được tin nhắn bị báo cáo** và 10 tin xung quanh nó. Không có API đọc toàn bộ hội thoại riêng tư.

---

## 7. Module 2 — Khóa học, bài giảng, video, flashcard

Quyết định #1: **Flashcard nằm trong học liệu**, là một loại bài học trong khóa học.
Vòng 2 #1: **Moderator/Admin tạo trực tiếp, không cần duyệt. Contributor tạo được nhưng phải qua Moderator/Admin duyệt.** Khóa học của Contributor đi theo đúng vòng đời 6.1: `DRAFT → PENDING → APPROVED/REJECTED → REMOVED`, xuất hiện trong hàng chờ SCR-14 với loại `COURSE`.

### 7.1 Mô hình
```
Course ─┬─ Chapter (Chương 1: Tên chương)
        │    └─ Lesson (Bài 1: Tên bài) type: VIDEO | READING | EXERCISE | FLASHCARD_SET
        │          ├─ VIDEO:         video_file_id, duration, transcript?
        │          ├─ READING:       body_markdown, attachments
        │          ├─ EXERCISE:      question group (dùng chung mô hình Question ở 4.1)
        │          └─ FLASHCARD_SET: cards [{front, back, example?, audio_file_id?}]
        └─ Review (sao + nhận xét, công khai)
```

### 7.2 Người học (SCR35, SCR36, SCR37)
| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/courses?q=&level=&skill=&page=` | U | Thẻ khóa học: ảnh, tiêu đề, mô tả ngắn, số bài học, số giờ, `rating_avg`, `rating_count` |
| GET | `/courses/{id}` | U | Tab Giới thiệu: mô tả, "Bạn sẽ học được gì?", trình độ (Cơ bản), số học viên, `my_enrollment` |
| GET | `/courses/{id}/curriculum` | U | Tab Nội dung: chương → bài, kèm tiến độ của tôi ("2/5") |
| POST | `/courses/{id}/enroll` | U | Đăng ký học (tính vào "100k học viên") |
| GET | `/courses/{id}/lessons/{lesson_id}` | U (đã đăng ký) | SCR36: nội dung bài. Video trả **URL HLS ký tạm thời** |
| PUT | `/courses/{id}/lessons/{lesson_id}/progress` | U | `{completed: true, position_seconds?}` |
| POST | `/lessons/{lesson_id}/flashcards/review` | U | `{card_id, grade: AGAIN\|HARD\|GOOD\|EASY}`. Lặp lại ngắt quãng (SM-2) |
| GET | `/me/flashcards/due?limit=` | U | Các thẻ đến hạn ôn |
| GET | `/courses/{id}/reviews?sort=featured\|newest&page=` | U | `meta.summary = {avg, count, distribution: {5: 78, 4: 15, 3: 5, 2: 1, 1: 1}}` (%) |
| PUT | `/courses/{id}/reviews/me` | U (đã đăng ký) | SCR37: `{stars, comment?}`. Mỗi người 1 đánh giá, công khai |
| DELETE | `/courses/{id}/reviews/me` | U | |

### 7.3 Quản lý khóa học — bản nháp SCR45 (danh sách), SCR40 / SCR40a–c (soạn), MD14 (xóa)
Đường dẫn dùng chung cho cả hai nhóm. Quyền: **C** (chỉ khóa học của mình) và **M** (mọi khóa học).
- Khi **Admin** tạo hoặc sửa: hiệu lực ngay.
- Khi **Moderator** tạo hoặc sửa: `status = DRAFT` → `submit` → hàng chờ, **chỉ Admin duyệt** (vòng 3, X3).
- Khi C tạo: `status = DRAFT`, phải gọi `POST /mod/courses/{id}/submit` để vào hàng chờ, Mod hoặc Admin duyệt.
- Contributor vào trình soạn khóa học từ SCR29, chip loại **"Khóa học"** (vòng 3, X7).
- Khi C sửa khóa đã duyệt: tạo revision (giống 6.1). Bản đang hiển thị giữ nguyên tới khi revision được duyệt.
- Duyệt/từ chối dùng chung API 6.4 (`/mod/contributions/{id}/approve|reject`), với `type = COURSE`.
| Method | Path | Mô tả |
|---|---|---|
| POST / PATCH / DELETE | `/mod/courses`, `/mod/courses/{id}` | Tạo/sửa/xóa khóa học. `status: DRAFT\|PENDING\|PUBLISHED\|REJECTED\|ARCHIVED` |
| POST | `/mod/courses/{id}/submit` · `/withdraw` | (C, M) Gửi duyệt / rút về nháp |
| POST / PATCH / DELETE | `/mod/courses/{id}/chapters[/{chapter_id}]` | Chương |
| POST / PATCH / DELETE | `/mod/chapters/{chapter_id}/lessons[/{lesson_id}]` | Bài giảng (mọi loại) |
| PUT | `/mod/courses/{id}/order` | `{chapters: [{id, lesson_ids: [...]}]}` sắp xếp lại |
| POST | `/mod/videos` | Tải video theo phần (tus/resumable) → chuyển mã sang HLS bất đồng bộ → `{video_id, status}` |
| DELETE | `/mod/videos/{id}` | Xóa video |
| POST / PATCH / DELETE | `/mod/lessons/{lesson_id}/flashcards[/{card_id}]` | Thẻ của bộ flashcard. Có `POST …/flashcards:import` nhập CSV |

Xóa khóa học đã có học viên → `ARCHIVED` (ẩn khỏi danh mục, học viên đã đăng ký vẫn xem được). Xóa cứng chỉ áp dụng khi khóa học chưa có ai đăng ký.

---

## 8. Module 5 (quản trị) — Báo cáo hệ thống, thống kê đóng góp, nhật ký

| Method | Path | Quyền | Màn hình | Mô tả |
|---|---|---|---|---|
| GET | `/admin/search?q=&types=USER,CONTENT,REPORT&limit_per_type=3` | M | DD13 Tìm kiếm quản trị (nháp) | `q` ≥ 2 ký tự. Trả `{USER: [...], CONTENT: [...], REPORT: [...]}`. Nội dung gồm **mọi trạng thái** (Mod chỉ thấy nội dung trong phạm vi quyền duyệt, xem 6.4). Người dùng tìm theo tên hoặc email trùng khớp hoàn toàn. Ghi nhật ký truy vấn. 60/phút |
| GET | `/admin/overview` | M | SCR46 Tổng quan (nháp) | KPI hôm nay so với hôm qua (người dùng mới, người dùng hoạt động, bài nộp, lượt truy cập, bài chấm AI), biểu đồ bài nộp 8 tuần, tình trạng chấm AI, top 5 người học, **việc cần xử lý** `{pending_reviews, open_reports, role_requests}` theo phạm vi quyền |
| GET | `/admin/reports/system?from=&to=&granularity=week\|month` | M | SCR28 | KPI kèm `delta_percent` so với kỳ trước, chuỗi thời gian, cơ cấu bài làm theo kỹ năng ("821 bài trong kỳ"), band trung bình theo kỹ năng |
| GET | `/admin/reports/contributions?from=&to=&granularity=&type=&contributor_id=` | M | SCR26 | Tổng gửi/duyệt/từ chối/chờ theo tuần hoặc tháng, tỷ trọng theo loại, bảng xếp hạng người đóng góp (thứ hạng, đã gửi, tỷ lệ duyệt, hoạt động gần nhất), nội dung mới gửi |
| GET | `/admin/reports/contributions/export?format=xlsx&…` | A | Nhật ký "Báo cáo nội dung đóng góp (Excel)" | Xuất Excel |
| GET | `/admin/audit-logs?actor_id=&action=&result=&from=&to=&cursor=` | A | Nhật ký hoạt động | "Ai làm gì, vào lúc nào" |
| POST | `/analytics/events` | G/U | — | Beacon ghi **lượt truy cập**: `{events: [{type: PAGE_VIEW, path, ts}]}`. Tối đa 20 sự kiện/lần, giới hạn tần suất, không chứa PII |

KPI của `/admin/reports/system` (⚠️ GIẢ ĐỊNH A09, cần xác nhận định nghĩa):
| Chỉ số | Định nghĩa |
|---|---|
| `attempts` (Lượt thi) | Số bài `submitted` trong kỳ |
| `visits` (Lượt truy cập) | Số **phiên truy cập**: dãy page view của cùng một client, ngắt khi rảnh quá 30 phút |
| `active_users` | Số người dùng khác nhau có ít nhất 1 hành động đã xác thực trong kỳ (DAU/WAU/MAU theo `granularity`) |
| `new_users` | Số tài khoản đã xác thực email trong kỳ |

Nhật ký (`audit_logs`) **chỉ được ghi thêm** (append-only), lưu ≥ 1 năm. Các hành động ghi lại: `ROLE_CHANGE`, `CONTENT_APPROVE`, `CONTENT_REJECT`, `CONTENT_REMOVE`, `REPORT_RESOLVE`, `EXPORT`, `ADMIN_LOGIN` (thành công/thất bại), `USER_LOCK`, `IP_BLOCK`, `SETTINGS_CHANGE`, `SCORE_OVERRIDE`. Mỗi bản ghi gồm `actor`, `role`, `target`, `result`, `ip` (đã che), `user_agent` và `metadata` trước/sau.

---

## 9. Module 6 — Bạn bè, nhắn tin, thông báo, realtime

### 9.1 Bạn bè (SCR-16, SCR-17, MD-04)
| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/friends?q=&page=` | U | Danh sách bạn: tên, ảnh, `streak_days`, `is_online` (theo cài đặt riêng tư). `meta.total` → "Bạn bè (12)" |
| DELETE | `/friends/{user_id}` | U | Hủy kết bạn (MD-04). Hội thoại chuyển **chỉ đọc**, lịch sử được giữ |
| GET | `/users/search?q=` | U | `q` ≥ 2 ký tự: tên, **email trùng khớp hoàn toàn** (không tìm một phần email, chống thu thập), hoặc `user_code`. Trả `relation: NONE\|REQUEST_SENT\|REQUEST_RECEIVED\|FRIENDS`, `target_band`. Tối đa 20 kết quả. Giới hạn 30 lần/phút |
| GET | `/users/{id}/profile` | U | "Xem hồ sơ": tên, ảnh, giới thiệu, band mục tiêu, streak. **Không** trả email |

### 9.2 Lời mời kết bạn (SCR-18, MD-08)
| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/friend-requests?direction=received\|sent&q=&page=` | U | `meta.counts = {received: 2, sent: 1}` |
| POST | `/friend-requests` | U | `{to_user_id}`. Sinh NT-01. Nếu người kia đã gửi lời mời cho mình → tự thành bạn. Giới hạn 50 lời mời/ngày |
| POST | `/friend-requests/{id}/accept` | Người nhận | Sinh NT-02 |
| POST | `/friend-requests/{id}/decline` | Người nhận | "Từ chối" (không báo cho người gửi) |
| DELETE | `/friend-requests/{id}` | Người gửi | Thu hồi lời mời (MD-08) |

### 9.3 Nhắn tin (SCR-19, SCR-20)
Theo Figma: chỉ **bạn bè** mới nhắn tin được với nhau. ⚠️ GIẢ ĐỊNH A08 (bạn chưa trả lời mục này).

| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/conversations?q=&cursor=` | U | Danh sách hội thoại: người kia, tin cuối ("Bạn: …"), thời gian, `unread_count`, `read_only` |
| POST | `/conversations` | U | `{user_id}` → lấy hội thoại 1-1 đã có hoặc tạo mới. Chưa là bạn → `403 NOT_FRIENDS` |
| GET | `/conversations/{id}/messages?before=&limit=50` | Thành viên | Tin nhắn, mới nhất trước |
| POST | `/conversations/{id}/messages` | Thành viên | `{client_message_id, body (≤ 2000 ký tự)}` + `Idempotency-Key` = `client_message_id`. Các trạng thái "Đang gửi…" và "Gửi lỗi → Gửi lại" do client quản lý. `read_only` → `403 CONVERSATION_READ_ONLY` |
| POST | `/conversations/{id}/read` | Thành viên | `{last_read_message_id}` → hiện "Đã xem ✓✓" ở máy người kia |
| DELETE | `/messages/{id}` | Người gửi | Thu hồi tin nhắn của mình (hiển thị "Tin nhắn đã bị thu hồi") |

Nội dung tin nhắn được mã hóa khi lưu (at rest) và lọc XSS khi hiển thị. Gửi tối đa 20 tin/10 giây.

### 9.4 Thông báo (NT-01 … NT-06)
| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/notifications?cursor=&unread_only=` | U | `meta.unread_count` |
| POST | `/notifications/{id}/read` | Chủ | |
| POST | `/notifications/read-all` | U | |

| Loại | Mã | Sinh bởi |
|---|---|---|
| NT-01 | `FRIEND_REQUEST_RECEIVED` | 9.2 POST |
| NT-02 | `FRIEND_REQUEST_ACCEPTED` | 9.2 accept |
| NT-03 | `MESSAGE_RECEIVED` | 9.3 (gộp theo hội thoại) |
| NT-04 | `CONTENT_APPROVED` | 6.4 approve |
| NT-05 | `CONTENT_REJECTED` (kèm lý do) | 6.4 reject |
| NT-06 | `ROLE_CHANGED` | 3.7 role |
| (thêm) | `ATTEMPT_GRADED`, `STUDY_REMINDER`, `CONTENT_WARNING`, `POST_REPLY` | 4.5, 3.5, 6.7, 6.6 |

### 9.5 WebSocket `/ws`
- Kết nối: `wss://…/api/v1/ws?ticket=<ticket>`. Lấy `ticket` dùng 1 lần, sống 30 giây, qua `POST /ws/ticket` (U). Không đưa access token lên URL.
- Server → client: `message.new`, `message.read`, `message.deleted`, `presence.changed`, `notification.new`, `attempt.graded`, `session.revoked`.
- Client → server: `typing` (⚠️ GIẢ ĐỊNH, không có trong Figma), `ping`.
- Phiên bị thu hồi → server đóng socket với mã `4001`.

Streak: số ngày liên tiếp có ít nhất 1 hoạt động học (nộp bài, hoàn thành bài học, ôn flashcard), tính theo giờ VN.

---

## 10. AI Assistant & hợp đồng AI Service nội bộ

### 10.1 Chatbot (AI Assistant `479:636`)
| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| POST | `/ai/chat/sessions` | U | Tạo phiên chat |
| GET | `/ai/chat/sessions?cursor=` | U | Lịch sử các phiên |
| GET | `/ai/chat/sessions/{id}/messages` | Chủ | Tin nhắn của phiên |
| POST | `/ai/chat/sessions/{id}/messages` | Chủ | `{content (≤ 2000)}` → stream **SSE** (`text/event-stream`: `delta`, `done`, `error`). Gợi ý nhanh: "Tư vấn khóa học", "Giải đáp IELTS", "Gợi ý lộ trình" |
| DELETE | `/ai/chat/sessions/{id}` | Chủ | Xóa phiên |

Bảo vệ: giới hạn 30 tin/giờ/người dùng. System prompt cố định ở server (client không gửi được). Không đưa PII của người khác vào ngữ cảnh. Lọc nội dung đầu ra.

### 10.2 Hợp đồng nội bộ Backend ↔ AI Service (không công khai)
Giao tiếp qua hàng đợi tin nhắn. AI Service không truy cập trực tiếp CSDL, chỉ nhận tệp qua URL ký tạm thời. Kết quả trả về qua callback nội bộ `POST /internal/ai/jobs/{job_id}/result`, xác thực bằng mTLS và chữ ký HMAC.

| Job | Input | Output |
|---|---|---|
| `AI_OCR` | ảnh viết tay | `{text, confidence, blocks}` |
| `AI_STT` | audio, ngôn ngữ `en` | `{transcript, words: [{w, start, end, conf}]}` |
| `AI_GRADE_WRITING` | task prompt, ảnh đề (Task 1), bài viết | `{band, criteria{4}, strengths[], improvements[], suggestions[]}` |
| `AI_GRADE_SPEAKING` | câu hỏi, transcript, audio (cho Pronunciation) | `{band, criteria{4}, per_part[], comment}` |
| `AI_PARSE_EXAM` | tệp PDF/DOCX/MP3 | `structured_content` (mục 4.1) kèm `confidence` từng câu |
| `AI_CHAT` | lịch sử hội thoại, hồ sơ học tập tóm tắt | luồng token |
| `AI_RECOMMEND` | thống kê kỹ năng của người học | `recommendations[]` |

Mỗi job có `model_version` và được lưu lại để kiểm toán và chấm lại. Mọi điểm AI đều kèm cờ `ai_generated: true`.

---

## 11. Bảo mật: chính sách & giới hạn tần suất

### 11.1 Mật khẩu & token
- Băm mật khẩu bằng **Argon2id** (m = 64 MB, t = 3, p = 1) có pepper. Chặn các mật khẩu đã bị lộ (k-anonymity).
- Token xác thực email và đặt lại mật khẩu: 256-bit ngẫu nhiên, **chỉ lưu bản băm SHA-256**, dùng 1 lần. Hạn: email 24 giờ, đặt lại mật khẩu 30 phút.
- Đổi hoặc đặt lại mật khẩu → thu hồi mọi phiên.

### 11.2 Đăng nhập & phiên
- Sai 5 lần theo cặp (tài khoản, IP) → khóa 15 phút (423).
- Một IP sai > 20 lần/giờ trên nhiều tài khoản → bắt CAPTCHA (428) cho IP đó.
- **Tối đa 3 phiên/tài khoản**: đăng nhập trên thiết bị thứ 4 thu hồi phiên cũ nhất, không gửi email (mục 3.2).
- Refresh token xoay vòng, phát hiện dùng lại → thu hồi cả chuỗi phiên.
- Phiên rảnh quá 30 ngày thì hết hạn. Thời hạn tuyệt đối 90 ngày.

### 11.3 Chống tạo tài khoản hàng loạt từ 1 IP (quyết định #5)
Đếm theo cửa sổ trượt **60 phút** trên mỗi IP (IPv6 gom theo /64). Ngưỡng có thể chỉnh ở `/admin/settings/security`:

| Số tài khoản đã tạo từ IP trong 60 phút | Hành động |
|---|---|
| ≥ 3 | Bắt buộc CAPTCHA khi đăng ký |
| ≥ 10 | Chặn đăng ký từ IP 24 giờ, ghi `security_event`, gắn cờ các tài khoản đã tạo để Admin xem (`/admin/security/ip-signups`) |

### 11.4 Bảng giới hạn tần suất (mặc định)
| Nhóm | Giới hạn |
|---|---|
| Toàn cục theo IP | 300 request/phút (vượt → 429, nghi DDoS → chặn ở WAF/edge) |
| `/auth/login` | 10/phút/IP |
| `/auth/register` | 5/giờ/IP (cộng mục 11.3) |
| `/auth/password/forgot`, `/auth/verify-email/resend` | 3/giờ/email, 10/giờ/IP. Gửi lại email: tối thiểu 60 giây giữa 2 lần (SCR04 đếm ngược) |
| `/uploads` | 30/giờ/người dùng |
| `/attempts/*/answers` | 12/phút/lượt làm bài |
| Nhắn tin | 20 tin/10 giây |
| `/users/search` | 30/phút |
| `/search` | 30/phút |
| `/ai/chat/*` | 30 tin/giờ |

### 11.5 Khác
- Chỉ dùng HTTPS (HSTS). CORS chỉ cho phép origin của frontend. Cookie `SameSite=Strict` cộng header `X-CSRF-Token` cho `/auth/refresh` và `/auth/logout`.
- Response có header bảo mật: CSP, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors 'none'`.
- Kiểm tra mọi dữ liệu đầu vào bằng schema. Lọc HTML theo danh sách trắng. Mọi truy vấn CSDL dùng tham số (parameterized).
- Che dữ liệu cá nhân trong log (email, IP). Che IP khi hiển thị cho người dùng (`113.xx.xx.xx`).
- Đáp án đề thi không bao giờ rời server trước khi bài được nộp.

---

## 12. Quyết định & các mục áp dụng theo đề xuất

### 12.1 Đã chốt (vòng 2 — 28/11/2026)
| ID | Nội dung | Quyết định |
|---|---|---|
| R1 | Ai tạo khóa học, bài giảng, video, flashcard | Mod/Admin tạo không cần duyệt. Contributor tạo được nhưng phải được Mod/Admin duyệt (mục 7) |
| R2 | Bình luận forum | Có (mục 6.6) |
| R3, R5 | Màn trình soạn đề có cấu trúc, màn bảo mật Admin | Đã tạo bản nháp SCR38, SCR39 trên Figma để chủ dự án xem (xem `03-figma-draft-screens.md`) |
| R4 | Đăng nhập thiết bị mới khi đã đủ giới hạn | Đá phiên cũ (cũ nhất), không gửi email (mục 3.2). **Vòng 3: giới hạn nâng lên 3 thiết bị** |
| R6 | Layout | Theo đa số Figma. **Đính chính (vòng 2):** không có màn nào dùng sidebar. Mọi màn đều dùng **header ngang**, chỉ khác **kiểu header**. Kiểu A (logo chữ "SUMMER BAND" + 6 mục chữ) có 27 màn. Kiểu B (logo icon, icon menu, ô tìm kiếm, tin nhắn, chuông, avatar + vai trò) có 15 màn người học và toàn bộ màn admin. → Người học trên desktop dùng **kiểu A** (đa số), đổi logo thành IELTS4U. Admin dùng kiểu B. **Web điện thoại: sidebar thu gọn (drawer ☰)** cho cả hai |

### 12.2 Các mục áp dụng theo đề xuất — **✅ chủ dự án xác nhận áp dụng toàn bộ ngày 29/11/2026 (C3)**
Các dòng dưới đây đã thành quyết định chính thức.

| # | Mục | Vấn đề | Cách đang áp dụng | Ảnh hưởng API |
|---|---|---|---|---|
| 1 | A06 | Ai xóa bài thi & dữ liệu học, xóa cứng hay mềm | Người học tự xóa bài của mình (xóa mềm, xóa cứng tệp sau 30 ngày). Admin xóa được mọi bài. Nút "Xóa" ở SCR33 `2014:390` (đã có, đã duyệt). `DELETE /me/learning-data` **chưa có giao diện** (xem docs/08, D1) | `DELETE /me/attempts/{id}`, `DELETE /me/learning-data`, `DELETE /admin/attempts/{id}` |
| 2 | A07 | "Đã ẩn", "Đã lên lịch", "Rút" | "Đã ẩn" = `REMOVED`. "Đã lên lịch" = `APPROVED` có `publish_at` tương lai. "Rút" = `PENDING → DRAFT` | Mục 6.1, 6.2 |
| 3 | A08 | Nhắn tin với người chưa là bạn | **Chỉ bạn bè**, đúng Figma. Hủy kết bạn → hội thoại chỉ đọc | `403 NOT_FRIENDS` |
| 4 | A09 | Định nghĩa KPI | Lượt thi = bài đã nộp. Lượt truy cập = phiên truy cập (ngắt khi rảnh 30 phút). Người dùng hoạt động = có hành động đã đăng nhập trong kỳ. Người dùng mới = đã xác thực email | Mục 8 |
| 5 | C02 | Tự lưu & hết giờ | Client tự lưu 10 giây/lần. Tiếp tục được trên thiết bị khác (thực tế chỉ 1 thiết bị). Hết giờ server tự nộp | `PATCH /attempts/{id}/answers` |
| 6 | C03 | Lỗi chấm AI | Tự thử lại 3 lần. Vẫn lỗi → `AI_FAILED`. Mod/Admin bấm chấm lại hoặc chấm tay (có ghi nhật ký) | `POST …/regrade`, `PATCH …/scores` |
| 7 | C04 | OCR viết tay | Tối đa 4 ảnh/task. Văn bản OCR được đưa vào ô soạn để người học sửa trước khi nộp. Chấm theo văn bản cuối cùng | Mục 4.4 |
| 8 | C05 | Khóa đăng nhập | Khóa theo cặp (tài khoản, IP) 15 phút sau 5 lần sai, kèm CAPTCHA theo IP | Mục 11.2 |
| 9 | C06 | "Email chưa xác thực" lộ email tồn tại | Chỉ báo khi mật khẩu đúng | `403 EMAIL_NOT_VERIFIED` |
| 10 | C07 | Khách xem được gì | ~~Xem trang chủ, đề, khóa học, bài đăng~~ → **vòng 8 (E1): khách chỉ thấy SCR01**, đăng nhập rồi mới vào được bất cứ màn nào | Mọi API nội dung là `U` |
| 11 | C08 | Moderator vs Admin | Moderator: duyệt nội dung, báo cáo vi phạm, thư viện, bài đăng, khóa học, xem báo cáo hệ thống, đổi role USER↔CONTRIBUTOR. Chỉ Admin: cấp Mod/Admin, bảo mật, cài đặt, nhật ký, xuất Excel | Mục 2 |
| 12 | B04 | Tiêu đề cột bị copy sai | SCR27: Mã bài · Người làm · Kỹ năng · Điểm · Trạng thái · Thời gian nộp. "Đóng góp của tôi": Tiêu đề · Loại · Trạng thái · Ngày gửi · Lượt dùng | Trường trả về theo tên cột mới |
| 13 | B05 | Hai bộ modal duyệt/từ chối | Dùng bộ **SCR32**. Lý do từ chối = hợp hai danh sách. Nhận xét 10–500 ký tự | Mục 6.4 |
| 14 | B06 | Đánh số SCR lệch, frame trùng | Lấy tên frame thực tế làm chuẩn. SCR04 dùng bản **có** "Đổi email" | — |
| 15 | B07 | Thang band mục tiêu | 5.0 → 8.0+ (theo màn Mục tiêu). Sửa "8.5" ở SCR-17 thành giá trị hợp lệ | enum `target_band` |
| 16 | B08 | Thông báo lỗi Quên mật khẩu | "Bạn đã yêu cầu quá nhiều lần. Vui lòng thử lại sau!" (3 lần/email/giờ) | Mục 3.3 |
| 17 | B09 | "Nháp" trong tab Báo cáo vi phạm | Đổi thành "Đã xử lý" | `status=RESOLVED` |
| 18 | B10 | Lỗi chính tả | Sửa: Simulation, IELTS, bài thi, read out loud, paraphrase, Từ vựng, "Grammatical Range & Accuracy" | — |
| 19 | B11 | Speaking Part 1 "13 questions" | Lấy số câu thực tế từ dữ liệu đề, không ghi cứng | `parts[].question_count` |
| 20 | D03 | Thiếu Module 3, 4 | Giữ nguyên đánh số của hướng dẫn. Khóa học/flashcard xếp vào M2, AI xếp vào mục 10 | — |

### 12.3 Thiết kế bổ sung
- Đã có bản nháp: SCR38–SCR43, SCR33 có nút Xóa và MD09 (xem `03-figma-draft-screens.md`).
- Header người học mới (logo IELTS4U + mục Diễn đàn) đã được duyệt ngày 28/11/2026.
- Vòng 3 (28/11/2026): SCR45, SCR46, SCR40a–c, SCR37b, DD08, DD09, DD10, MD06b, MD10, MD11, MD13, MD14 và 4 màn mobile M01–M03 (xem `06-round3-decisions.md`).

### 12.4 Đã chốt (vòng 3 — 28/11/2026)
| ID | Nội dung | Quyết định | Ảnh hưởng API |
|---|---|---|---|
| X1 | Số thiết bị | Tối đa **3 thiết bị** đồng thời. SCR11 giữ danh sách thiết bị (phương án b) | `max_sessions_per_user = 3`, thiết bị thứ 4 đá phiên cũ nhất (3.2, 3.6, 11.2) |
| X2 | Header | Mọi màn người học dùng **kiểu A**. "A-IELTS" là chatbot AI → chỉ còn **nút nổi góc dưới phải** | Không đổi |
| X3 | Nội dung do Mod tạo | **Phải được Admin duyệt** | Ma trận duyệt (mục 2), phạm vi hàng chờ (6.4), khóa học (7.3) |
| X4 | Speaking | ~~hoặc trực tiếp với Examiner~~ → **vòng 9: chỉ câu hỏi ghi sẵn**, bỏ hẳn Examiner | Không có `speaking_mode` (4.4) |
| X5 | Mobile | Suy quy tắc từ desktop rồi dựng nháp | Không đổi |
| X6 | Rút nội dung | "Rút về Nháp" | `POST /contributions/{id}/withdraw` (6.2) |
| X7 | Contributor tạo khóa học | Thêm loại "Khóa học" ở SCR29 | `type = COURSE` (6.1, 7.3) |
| X8 | MD-03/MD-07 và SCR32 | Theo chỉnh sửa của chủ dự án: SCR32 Phê duyệt → MD-07 xác nhận cuối. **MD-03 đã bỏ** (vòng 7). Từ chối chỉ dùng SCR32 | Không đổi (6.4) |
| X9 | Chuyên mục "Thảo luận" | **Giữ** | `posts.category`: `ANNOUNCEMENT`\|`TIP`\|`NEWS`\|`DISCUSSION` |
| Q2 | Đóng góp của tôi | Chỉ hiện nội dung của chính Contributor | `GET /me/contributions` luôn lọc theo người gọi |
| Q4 | Thanh điều hướng người học | Bỏ mục "Tài khoản" (đã có menu ở avatar), thêm icon tìm kiếm | — |
| Q9 | Tìm kiếm | **Tìm chung** (DD11) | `GET /search?q=&types=EXAM,COURSE,POST,USER&limit_per_type=3` (U, `q` ≥ 2 ký tự, chỉ nội dung đã xuất bản, nhóm USER theo quy tắc `/users/search`, 30/phút) |
| C2 | Trang chủ khách | Bỏ "Trang chủ · Chưa đăng nhập". **SCR01** là trang cho khách, đăng nhập xong vào SCR44. Đăng xuất về SCR01 | Không đổi |
