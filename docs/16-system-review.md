# 16 · Rà soát toàn hệ thống (vòng 27)

Nhánh code: `feature/system-build`, PR [DuongThai2712/IELTS4U#1](https://github.com/DuongThai2712/IELTS4U/pull/1). Commit `23f2047` → `5a55812`.

Chủ dự án chọn hướng 1 (rà toàn hệ thống) và hướng 3 (mô tả tổng hợp cho PR #1). Tài liệu này ghi cách rà, những gì tìm thấy và cách sửa từng mục.

## 1. Cách rà

| Hạng mục | Cách làm |
|---|---|
| Figma ↔ code | Lấy toàn bộ frame trong Figma: 112 frame cấp trên, các frame trong 4 vùng "Đã duyệt"/"Bản nháp", và các frame DD/MD/ST/M. Tìm mã node của từng frame trong code. Frame nào không có thì kiểm tra tay xem đã làm dưới tên khác hay chưa làm. |
| Kiểm thử trên trình duyệt | Script Playwright đăng nhập bằng Admin và Contributor, mở lần lượt 48 trang người học và quản trị. Ghi lại lỗi JS, phản hồi HTTP ≥ 400 và trang báo 404/403/500. |
| Phân quyền API | Liệt kê 178 route API. Kiểm tra 13 route công khai, sau đó viết test cho mọi route có `{id}` mà người dùng thường gọi được. |
| Bảo mật cấu hình | Header CSP, cấu hình nginx, URL ký tạm thời cho tệp và video. |

## 2. Lỗi tìm thấy và đã sửa

| # | Mức | Lỗi | Nguyên nhân | Sửa |
|---|---|---|---|---|
| 1 | 🔴 | Realtime không bao giờ kết nối được (web luôn rơi về chế độ hỏi lại 5 giây) | CSP `connect-src 'self'` chặn WebSocket tới Reverb, vì Reverb chạy ở cổng khác | `SecurityHeaders` thêm `ws(s)://host:port` của Reverb khi khác nguồn. `infra/nginx.conf` chuyển `/app/` qua cùng tên miền, cổng 443. Địa chỉ cho trình duyệt gom vào `config/broadcasting.php` (`browser`). |
| 2 | 🔴 | Mục "Trang chủ" trên header và logo dẫn tới 404 | SCR44 bị hoãn từ giai đoạn 1 ("phụ thuộc dữ liệu Module 1, 2, 5") nhưng chưa làm lại | Dựng SCR44 (mục 3.1) |
| 3 | 🔴 | Icon kính lúp trên header dẫn tới 404 `/tim-kiem` | DD11 chưa làm | Dựng DD11 (mục 3.2) |
| 4 | 🟠 | Trang Mục tiêu học tập lỗi JS khi người dùng chưa đặt mục tiêu (ví dụ tài khoản Admin bỏ qua SCR06) | `response()->json(null)` của Laravel trả `{}` thay vì `null` | `GET /me/goals` trả đúng `null` |
| 5 | 🟠 | Nút "Đổi ảnh" bị khóa ("Sẽ có ở giai đoạn 2") | MD06 bị hoãn | Dựng MD06 (mục 3.3) |
| 6 | 🟠 | `avatar_url` trả khóa lưu trữ thô (ở `/me`, đăng nhập, bài đăng) thay vì URL | Lỗi tiềm ẩn, chưa lộ vì trước giờ chưa đổi được ảnh | Trả URL có chữ ký 1 giờ |
| 7 | 🟡 | Moderator mở bài đăng nháp thấy bài nhưng bình luận báo 404 | `comments` dùng quy tắc hiển thị khác `show` | Dùng chung quy tắc |
| 8 | 🟡 | Email xác thực / đặt lại mật khẩu chỉ là vài dòng chữ | EM01/EM02 bị hoãn | Dựng email HTML (mục 3.4) |

## 3. Màn bổ sung

### 3.1 SCR44 · Trang chủ đã đăng nhập (`2024:397`) — `/trang-chu`

`GET /me/home` (`HomeController`) gọi lại đúng API của từng màn gốc, nên số liệu và quy tắc luôn khớp:

| Khối | Nguồn dữ liệu (quy tắc đã duyệt) |
|---|---|
| Hero | "CHÀO {TÊN HIỂN THỊ}!"; "Tiếp tục hành trình đạt band {mục tiêu}"; "Bạn đã hoàn thành N bài thi thử. Hôm nay hãy luyện thêm {kỹ năng của Gợi ý} nhé!". Nút → Thi thử. |
| 3 thẻ số | Giống SCR33: toàn bộ bài đã nộp có điểm |
| Gợi ý luyện tập, Mục tiêu của bạn | Giống SCR24 (`DashboardService::home`): công thức % mục tiêu vòng 24; gợi ý = 1 đề chưa làm của kỹ năng yếu nhất trong 30 ngày |
| Đề thi gợi ý cho bạn | 3 thẻ SCR21 (`components/exam/ExamCard`, SCR21 cũng dùng chung): đề đang làm dở → đề mới nhất chưa làm → đề đã làm |
| Khóa học của bạn | 2 khóa đã tham gia, học gần nhất trước. "Đã học x/y bài", "Học tiếp →" mở bài học gần nhất. |

Trạng thái rỗng: chưa có mục tiêu → "Bạn chưa đặt mục tiêu học tập" + nút "Đặt mục tiêu"; chưa làm bài → câu mời làm bài đầu tiên; chưa tham gia khóa nào → liên kết "Khám phá khóa học →".

### 3.2 DD11 · Tìm kiếm chung (`2040:437`)

- `GET /search?q=` (`SearchController`): 4 nhóm Đề thi / Khóa học / Diễn đàn / Người dùng, mỗi nhóm tối đa 3 kết quả, 60 lần/phút.
- Chỉ trả nội dung đã xuất bản. Người dùng: tìm như SCR-17 (email phải trùng khớp hoàn toàn, không trả email); streak chỉ hiện với bạn bè.
- Web: `components/search/LearnerSearch` xổ dưới kính lúp, canh phải, cùng kiểu thẻ với DD13.
- "Xem thêm ›" mở màn tìm của module kèm `?q=` (SCR21, SCR35, SCR41, SCR-17). `lib/searchParam.ts` cho các màn này nhận từ khóa, kể cả khi đang ở sẵn màn đó.

### 3.3 MD06 · Cắt ảnh đại diện (`133:1234`) và rê chuột ảnh (`133:1181`)

- Bấm ảnh hoặc "Đổi ảnh" → chọn tệp. Tệp phải là JPG/PNG ≤ 2 MB (kiểm tra trước khi mở).
- Khung toàn màn hình nền `#efe2cf`: kéo ảnh (chuột, cảm ứng hoặc phím mũi tên), thanh "Thu nhỏ — Phóng to" (1×–3×), vòng xem trước 100px.
- Xác nhận → canvas cắt 512×512 PNG → `POST /uploads` (avatar; máy chủ mã hóa lại ảnh) → `PUT /me/avatar`. Ảnh cũ bị xóa.
- Rê chuột lên ảnh: tối ảnh và hiện biểu tượng máy ảnh.

### 3.4 EM01 · EM02 — email HTML (`108:302`, `130:729`)

- `resources/views/emails/action.blade.php`: bố cục bằng bảng và style nội dòng, vì nhiều ứng dụng email bỏ thẻ `<style>` và không hiện SVG.
- Logo và hình thư được chuyển sang PNG 2× (`apps/web/public/email`, tải qua `WEB_ORIGIN`).
- Giữ cỡ chữ Figma; lề theo tỉ lệ khung 1440 nên email co lại được trên điện thoại.
- Địa chỉ hỗ trợ ở chân email lấy từ `SUPPORT_EMAIL`.

## 4. Kết quả kiểm tra bảo mật

- **Route công khai (13):** đăng nhập/đăng ký/quên mật khẩu/xác thực, `analytics/events`, `realtime/config` (không trả secret), `files/raw` và `videos/{id}/hls` (đều kiểm tra chữ ký HMAC có hạn). Không có route nào lộ dữ liệu.
- **Phân quyền:** 86 route cần đăng nhập, 31 route Contributor, 48 route Moderator, 18 route Admin.
- **`SecurityAuditTest` (mới), người dùng B:**
  - Không lấy được URL tệp của A.
  - Không đọc/gửi/xóa phiên chat AI của A.
  - Không sửa/xóa bình luận của A.
  - Không xem đóng góp của A, không đánh dấu thông báo của A, không thu hồi phiên đăng nhập của A.
  - Dữ liệu của A giữ nguyên sau các lần thử.
  - (IDOR bài thi, chat AI, hội thoại đã có trong Module1Test và Module6Test.)
- **Chưa đăng nhập → 401; User/Contributor gọi API kiểm duyệt/quản trị → 403; Moderator không xuất danh sách người dùng, không đổi vai trò.**
- **Yêu cầu bảo mật của `CLAUDE.md` đều có:**
  - Thu hồi phiên: `DELETE /me/sessions/{id}`, `DELETE /me/sessions`; refresh token xoay vòng, dùng lại token cũ → thu hồi cả chuỗi.
  - Giới hạn thiết bị đồng thời: `max_sessions_per_user`; thiết bị thứ N+1 đá phiên cũ nhất (ST05).
  - Nhiều tài khoản từ 1 IP: sự kiện `SIGNUP_IP_THRESHOLD`; Admin chặn IP ở SCR39.
  - Chống dò mật khẩu: khóa đăng nhập, giới hạn tần suất, CAPTCHA Turnstile.

## 5. Kiểm thử

- PHPUnit: **49 bài, 1047 khẳng định, đều đạt** (thêm 4 bài trong `SecurityAuditTest`).
- Web: `tsc` không lỗi, `eslint` không lỗi (còn 1 cảnh báo cũ ở `quan-tri/bai-thi`), build tĩnh thành công.
- Playwright mở 48 trang:
  - Admin: không còn lỗi.
  - Contributor: chỉ còn các trường hợp chặn đúng — bài làm, hội thoại, bản nháp của người khác (404); bài học của khóa chưa đăng ký (403); trang quản trị (403).

## 6. Diễn giải khi Figma không nói rõ (cần chủ dự án xác nhận)

1. SCR44: thứ tự chọn 3 đề gợi ý (đang làm dở → chưa làm → đã làm) và các trạng thái rỗng ở mục 3.1.
2. SCR44: phần "kỹ năng nên luyện" trong câu hero lấy từ khối "Gợi ý luyện tập" (ví dụ "Writing Task 2").
3. DD11: "Xem thêm ›" ở nhóm Người dùng mở SCR-17 và tìm ngay; bấm một người là bạn bè → SCR-16, chưa là bạn → SCR-17 với tên người đó.
4. MD06: ảnh lưu 512×512 PNG; mức phóng to 1×–3×.
5. EM01/EM02: email co theo màn hình người đọc, giữ cỡ chữ Figma; nút giữ màu xanh ngọc `rgba(23,255,236,0.7)` đúng Figma.

## 7. Còn mở (chờ chủ dự án quyết định)

| # | Vấn đề | Đề xuất |
|---|---|---|
| A | **Bản mobile.** Figma có M01–M05 (390px) và quy tắc D3 ("dưới 768px dùng bản mobile"). Code hiện chỉ có bản máy tính; màn hẹp hơn được thu nhỏ. Làm mobile cho **mọi** màn người học là khối lượng lớn (khoảng 40 màn). | (a) Làm đúng 5 màn M01–M05 + sidebar; các màn khác giữ bản thu nhỏ. Hoặc (b) làm mobile cho toàn bộ màn người học theo quy tắc `docs/06` §4. |
| B | **D1 · "Xóa toàn bộ dữ liệu học"** (`docs/08`): chưa có màn và chưa có API (chỉ có xóa từng bài ở SCR33). `CLAUDE.md` có mục "Xóa: bài thi & dữ liệu học". | Thêm nút "Xóa dữ liệu học" ở SCR11 Bảo mật & thiết bị, xác nhận mạnh kiểu MD14 (gõ lại cụm từ). Xóa bài làm, tiến độ khóa học, lịch sử flashcard, streak. |

## 8. Sửa sau rà soát: phòng thi co giãn theo màn hình (13/12/2026)

**Hiện tượng** (chủ dự án báo, kèm ảnh màn hình rộng khoảng 1913px):
- Màn làm bài của cả 4 kỹ năng dựng trên khung cố định rộng 1440px và không căn giữa.
- Màn rộng hơn 1440px: nội dung dồn sát bên trái, bên phải trống.
- Màn hẹp hơn (1280, 1366): nút Submit bị cắt, khung câu hỏi Reading và biểu đồ Writing bị che, phải cuộn ngang.

**Sửa** (`apps/web/src/app/(exam)/layout.tsx`, commit `a2fa245`), áp dụng quy tắc D3 giống khu quản trị:
- Cửa sổ hẹp hơn 1440px: thu nhỏ cả khung bằng CSS `zoom` = độ rộng cửa sổ / 1440.
- Cửa sổ rộng hơn: giữ 1440px và căn giữa, như các trang người học khác.
- Bỏ cuộn ngang.

**Kiểm tra:** chụp Listening, Reading, Writing, Speaking ở 1280×720, 1366×768, 1536×864, 1920×1080 và 2560×1440. Không còn phần nào bị cắt, không còn cuộn ngang. Hộp thoại "Xác nhận nộp bài" vẫn nằm giữa màn hình khi khung bị thu nhỏ.

**Bổ sung cùng ngày** (chủ dự án đồng ý, commit sau `a2fa245`). Thay đổi này lệch có chủ đích khỏi số đo dọc của Figma.

- **Vừa một màn hình:**
  - Layout truyền biến `--room-h` = chiều cao cửa sổ chia cho mức thu nhỏ.
  - Listening và Reading thu gọn khoảng cách dọc. Hai khung câu hỏi chiếm phần còn lại và tự cuộn; thanh chuyển Part luôn nằm ở đáy.
  - Màn quá thấp thì khung câu hỏi giữ tối thiểu 260px, phần còn lại của trang cuộn.
- **Writing chia dọc:**
  - Cột trái: "Phần yêu cầu đề bài" (đề + biểu đồ, tự cuộn).
  - Cột phải: thanh công cụ và ô viết, hoặc vùng tải ảnh viết tay.
  - Hai cột bằng nhau trong bề rộng 1269px, thanh chọn Task ở đáy.
- **Speaking:** giữ nguyên.
- **Kiểm tra:** ở 1280×720, 1366×768, 1920×1080 và 2560×1440, chiều cao trang bằng đúng chiều cao cửa sổ với Listening, Reading và Writing. Gõ bài và tải ảnh viết tay đều hoạt động trong bố cục mới.

**Sửa theo review tự động của Graphify cho PR #4** (commit `c3f5162`):

| # | Lỗi review nêu | Sửa |
|---|---|---|
| 1 | Màn hẹp: khung hiện ở 1440px một khung hình rồi mới co lại | Tính mức thu nhỏ bằng `useLayoutEffect` (chạy trước khi trình duyệt vẽ). Kiểm tra: ngay khung hình đầu tiên đã ở mức thu nhỏ cuối cùng. |
| 2 | `overflow-x: hidden` cắt mất phần tràn, không cuộn tới được | Trả lại `overflow-x: auto`. Từ 1008px trở lên khung vừa khít nên không có cuộn ngang; chỉ màn hẹp hơn mới cuộn. |
| 3 | Điện thoại 320px bị thu còn khoảng 0,22, chữ không đọc được | Thu nhỏ tối thiểu 0,7 (chữ 16px → khoảng 11px); hẹp hơn thì cuộn ngang. Bản mobile riêng M01–M05 vẫn chờ quyết định A ở §7. |

**Review Graphify lần 2 cho PR #4** (trên commit `c3f5162`):

| # | Lỗi review nêu | Kết quả |
|---|---|---|
| 1 | Writing: đề dài làm hàng lưới hai cột phình quá chiều cao vùng làm bài | **Không tái hiện, không sửa.** Hai ô lưới (`.left`, `.editor`) đều có `min-height: 0`, nên hàng lưới không phình theo nội dung. Đã thử đề 120 dòng, ảnh cao 2000px và bài viết 4000 từ ở cửa sổ cao 600 và 800px: khung đề và ô viết tự cuộn, thanh Task vẫn nằm trong vùng làm bài. |
| 2 | Listening/Reading: màn thấp, thanh chuyển Part tràn khỏi khung | **Đã sửa** (commit `6d1e734`). Tái hiện được khi hướng dẫn dài 3 dòng: thanh Part tràn 13px, ở mọi chiều cao mà hai khung câu hỏi chạm mức tối thiểu 260px. Nay `.wrap` lấy chiều cao màn hình làm mức tối thiểu và được cao thêm khi cần. `.panels` có `contain: size` để nội dung câu hỏi không làm trang dài ra. Trường hợp bình thường không đổi: trang vẫn cao đúng một màn hình ở 1280–2560px. |
