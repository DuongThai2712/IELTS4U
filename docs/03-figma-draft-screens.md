# Màn hình bổ sung (BẢN NHÁP) trên Figma

- Ngày: 28/11/2026
- Vị trí: file Figma `07CDt4E9v9Rog9ki0p1mU6`, Page 1, section **"[Đã duyệt 29/11/2026] Màn bổ sung"** (trước đây là "[BẢN NHÁP – Claude] Màn bổ sung chờ chủ dự án duyệt") (node `2004:371`), nằm bên phải mọi frame hiện có.
- Cách dựng: **nhân bản khung SCR27** (header "Quản trị", nền `#F7F0DD`, font Be Vietnam Pro), rồi thay phần nội dung. Nút dùng instance của component `Button` (`46:269`). Màu lấy đúng bảng màu trong file: chính `#C47F2C`, viền `#F2C282`, chữ phụ `#8A8980`.
- Trạng thái: ✅ **Đã duyệt toàn bộ ngày 29/11/2026.** Là thiết kế chuẩn để code. Các section đã đổi tên thành "[Đã duyệt 29/11/2026] …", và chữ "BẢN NHÁP" đã bị bỏ khỏi tên frame.

## ⚠️ Quy tắc đồng bộ thiết kế (bắt buộc, theo phản hồi của chủ dự án ngày 28/11/2026)
Bản nháp **không được tự thiết kế**, mà phải đồng bộ đúng như các màn gốc:
1. **Ưu tiên nhân bản khối có sẵn** (thẻ, bảng, tab, nút, modal) từ màn gốc rồi chỉ thay chữ. Chỉ tự dựng khi file không có khối tương đương, và khi đó vẫn phải theo các quy tắc dưới.
2. **Chữ ở màn người học** dùng đúng 7 text style của file:

| Style | Thông số |
|---|---|
| Heading1 | Bold 40 |
| Heading2 | SemiBold 32 |
| Heading3 | SemiBold 20 |
| Body1 | Light 20 |
| Body2 | Light 16 |
| Caption | Light 14 |
| Label | Medium 18 |

3. **Chữ ở màn quản trị** dùng đúng bộ cỡ của SCR27 / SCR-14:

| Vai trò | Thông số |
|---|---|
| Tiêu đề trang | Bold 32 |
| Đường dẫn | Regular 12 |
| Mô tả | Regular 14 |
| Tiêu đề thẻ | SemiBold 18 |
| Nhãn trường | SemiBold 14 |
| Đầu bảng | Bold 13 |
| Nội dung bảng | Regular 13 / SemiBold 13 |
| Nhãn trạng thái | Medium 13 |
| Nút nhỏ | Medium 12 |
| Ô nhập | Regular 16 |
| Thẻ chỉ số | Light 25 / Light 40 (thẻ đang chọn SemiBold) |

4. **(Đã thay ở vòng 3–4, xem `06` mục 2 và 10: mọi màn người học dùng kiểu A; thanh còn 6 mục, bỏ "Tài khoản", rộng 790px; thêm icon tìm kiếm và tin nhắn.)** Thanh điều hướng giữ nguyên thông số gốc. Kiểu A: Bold 25, giãn đều trong khung 887px, gạch chân 103px. Thay đổi đã duyệt: logo IELTS4U và thêm mục "Diễn đàn" (vẫn vừa khung ở cỡ 25). Màn nhân bản từ màn dùng header kiểu B (Bạn bè, Hộp thư…) thì giữ nguyên header kiểu B.
5. Chỉ dùng màu đã có trong file.

Lần sửa ngày 28/11/2026: trả nav của SCR41/42/43/SCR33-nháp về Bold 25 giãn đều. Chuyển 153 đoạn chữ ở màn người học sang text style và 296 đoạn chữ ở màn quản trị sang bộ cỡ admin. Thay khối chỉ số SCR39 bằng bản nhân bản khối chỉ số của SCR27.

## SCR38 · Soạn đề có cấu trúc (Moderator) — node `2004:372`
Giải quyết mục R3 (quyết định #3: Moderator nhập tay / AI phân giải / form có cấu trúc).

| Vùng | Nội dung | API (`02-api-specification.md`) |
|---|---|---|
| Header | Tab "Nội dung" đang chọn | — |
| Hành động | "✦ Phân giải bằng AI", "Lưu nháp", "Duyệt & xuất bản" | `POST /mod/contributions/{id}/ai-parse`, `PUT …/structured-content`, `POST …/approve` |
| Banner AI | Tóm tắt kết quả phân giải và cảnh báo "Kết quả AI không bao giờ tự xuất bản" | `GET /contributions/{id}/ai-parse` |
| Cột trái "Cấu trúc đề" | Chọn kỹ năng → danh sách Passage/Part kèm trạng thái đủ/thiếu đáp án, "+ Thêm passage", tóm tắt thời lượng/số câu | mô hình 4.1 |
| Cột giữa "Trình soạn" | Tiêu đề + nội dung bài đọc (stimulus). Các **nhóm câu hỏi**: loại câu (dropdown), yêu cầu đề bài, bảng câu (số, nội dung, **đáp án**, **độ tin cậy AI**). Câu thiếu đáp án viền đỏ. Đáp án điền từ cho phép biến thể bằng dấu `|`. "+ Thêm câu", "+ Thêm nhóm câu hỏi" | `answer_key`, `confidence` |
| Cột phải | Xem trước tệp gốc theo trang để đối chiếu. Checklist "Kiểm tra trước khi duyệt". Nút duyệt chỉ bật khi đạt hết | `409 STRUCTURE_INCOMPLETE` |

Contributor dùng lại đúng màn này (bỏ nút "Duyệt", thay bằng "Gửi duyệt") để nhập đề có cấu trúc ngay từ đầu.

## SCR39 · Bảo mật hệ thống (Admin) — node `2004:774`
Giải quyết mục R5 (quyết định #5).

| Vùng | Nội dung | API |
|---|---|---|
| Header | Tab "Cài đặt" đang chọn. Nút "Xem nhật ký" | `GET /admin/audit-logs` |
| Chỉ số | Phiên đang hoạt động · Đăng nhập thất bại 24h · Tài khoản bị khóa · IP bị chặn (cùng kiểu thẻ với SCR27) | `GET /admin/security/events` (tổng hợp) |
| Cấu hình bảo mật | Số thiết bị tối đa = **1** (đăng nhập mới đăng xuất phiên cũ, không gửi email). Hết hạn khi không hoạt động 30 ngày. Khóa sau 5 lần sai, khóa 15 phút (theo cặp tài khoản + IP). Tạo tài khoản từ 1 IP: cửa sổ 60 phút, CAPTCHA khi đạt 3, chặn 24 giờ khi đạt 10. "Khôi phục mặc định", "Lưu cấu hình" | `GET/PUT /admin/settings/security` |
| IP tạo nhiều tài khoản bất thường | Bảng IP (đã che), số tài khoản, khoảng thời gian, lần gần nhất, trạng thái (Đã chặn / Bắt CAPTCHA / Theo dõi), nút "Xem tài khoản", "Chặn IP" / "Bỏ chặn", "+ Chặn IP thủ công" | `GET /admin/security/ip-signups`, `POST/DELETE /admin/security/ip-blocks` |
| Sự kiện bảo mật gần đây | Dùng lại refresh token, khóa đăng nhập, chặn IP tự động, đăng nhập mới thay phiên cũ | `GET /admin/security/events` |

## Đợt 2 — section "[BẢN NHÁP – Claude] Khóa học · Diễn đàn · Flashcard (chờ duyệt)" (node `2008:378`, nằm dưới section đợt 1)

### Bảng màu & tone đã dùng (lấy từ chính file Figma, không thêm màu mới)
| Vai trò | Phía người học (SCR35/36) | Phía quản trị (SCR27/29) |
|---|---|---|
| Nền trang | `#F7F0DF` | `#F7F0DD` |
| Màu chính (nút, link, nhãn) | `#C47F2C` | `#C47F2C` |
| Đang chọn / tab active | `#8A5A1F` (nút Primary · Pressed) | nền tab `#EFE2CF` |
| Thẻ nội dung | nền `#F6F1E5`, viền `#D99535`, bo 16 | nền `#FFFFFF`, viền `#F2C282`, bo 12 |
| Viền phụ / ô nhập | `#E1B16E` | `#DFD3C5` |
| Nhãn nhạt | `#EFE2CF` chữ `#8A5A1F` | `#EFE2CF` |
| Chữ phụ | `#857B7B`, xám xanh `#8A9B83` | `#8A8980` |
| Trạng thái | xanh `#BDF0B4`/`#1E6B2A`, vàng `#F3C98B`/`#7A4A0E`, đỏ `#FDE2E2`/`#B91C1C` (dùng lại từ SCR27 "Đã chấm / Đang xử lý / Lỗi") | như bên trái |
| Font | Be Vietnam Pro (Light/Regular/Medium/SemiBold/Bold) | như bên trái |
| Nút | instance component `Button` (`46:269`) | như bên trái |

### SCR40 · Soạn khóa học (Mod/Admin · Contributor) — node `2008:379`
Khung admin (nhân bản SCR27), tab "Nội dung".
| Vùng | Nội dung | API |
|---|---|---|
| Hành động | Nhãn trạng thái "Bản nháp", "Xem trước", "Lưu nháp", "Xuất bản" (Contributor: "Gửi duyệt") | `POST/PATCH /mod/courses`, `POST /mod/courses/{id}/submit` |
| Thông tin khóa học | Ảnh bìa (kéo thả, 16:9, ≤ 5 MB), tiêu đề, mô tả ngắn, trình độ, kỹ năng (chọn nhiều), "Bạn sẽ học được gì?" | `PATCH /mod/courses/{id}` |
| Chương trình học | Chương thu/mở, kéo thả (⋮⋮) sắp xếp, mỗi bài có nhãn loại (Video / Bài đọc / Bài tập / Flashcard), thời lượng/số thẻ/số câu, trạng thái chuyển mã video, "+ Thêm bài học", "+ Thêm chương" | `…/chapters`, `…/lessons`, `PUT /mod/courses/{id}/order` |
| Soạn bài học | Chọn loại bài. Với Flashcard: bảng thẻ (mặt trước, mặt sau + ví dụ), "+ Thêm thẻ", "Nhập CSV" | `/mod/lessons/{id}/flashcards`, `…/flashcards:import` |
| Video | Tệp, dung lượng, thời lượng, thanh tiến độ chuyển mã HLS | `POST /mod/videos` |

### SCR41 · Diễn đàn – Danh sách bài đăng — node `2008:781`
Khung người học (nhân bản SCR35). Tiêu đề "DIỄN ĐÀN" kiểu "KHÓA HỌC", ô tìm kiếm cùng kiểu.
- Tab chuyên mục dùng nút Primary (đang chọn = Pressed `#8A5A1F`): Tất cả · Thông báo · Mẹo học · Tin tức · Thảo luận. Nút "+ Đăng bài" (Secondary) chỉ hiện với Contributor trở lên.
- Thẻ bài đăng: chuyên mục, "📌 Đã ghim", thời gian, tiêu đề, trích đoạn, tác giả + vai trò, lượt thích, số bình luận. Có phân trang.
- Cột phụ: Chủ đề nổi bật, Quy tắc diễn đàn, "Bài của tôi" (trạng thái Chờ duyệt).
- API: `GET /posts?category=&q=`, `POST /contributions` (`type=POST`).

### SCR42 · Diễn đàn – Chi tiết bài đăng & bình luận — node `2008:847`
- Bài viết: chuyên mục/thẻ, tiêu đề, tác giả, nội dung, "♥ Đã thích", số bình luận, Chia sẻ, Báo cáo.
- Bình luận: sắp xếp Mới nhất/Nổi bật, ô viết (tối đa 2000 ký tự) + nút Gửi, trả lời lồng 1 cấp (nhãn "Tác giả"), "đã chỉnh sửa", "Sửa · Xóa" cho bình luận của mình, "Bình luận đã bị xóa", "Xem thêm 3 trả lời", "Tải thêm bình luận".
- Cột phụ: Về tác giả (nút Kết bạn), Bài liên quan.
- API: mục 6.6 (`/posts/{id}/comments`, `/comments/{id}/replies`, `…/like`, `POST /reports`).

### SCR43 · Học flashcard — node `2008:913`
Nhân bản SCR36 (giữ cột "Danh sách bài học", thay vùng video).
- Thống kê thẻ Mới/Đang học/Đã thuộc, "Thẻ 8/20", thanh tiến độ.
- Thẻ mặt trước (từ, phiên âm, loại từ, nghe phát âm, gợi ý "nhấn hoặc Space để lật"). Bản xem trước mặt sau (nghĩa, ví dụ, từ liên quan).
- 4 nút mức nhớ: Học lại / Khó / Tốt / Dễ, kèm khoảng ôn lại và phím tắt 1–4. Nút "Bài tiếp theo" giữ nguyên.
- API: `POST /lessons/{id}/flashcards/review` (`AGAIN|HARD|GOOD|EASY`), `GET /me/flashcards/due`.

### Header người học mới — **ĐÃ DUYỆT (28/11/2026)**, áp dụng cho mọi màn người học
1. Logo chữ "SUMMER BAND" → **"IELTS4U"** (quyết định #6).
2. Thêm mục **"Diễn đàn"** vào nav (sau "Khóa học"). Để vừa chỗ: cỡ chữ nav 25 → 22, khoảng cách 23 → 26 (căn trái thay vì giãn đều).

### SCR33 · Lịch sử bài thi – có nút Xóa — node `2014:390`
Nhân bản SCR33 gốc (không sửa frame gốc), dùng header mới.
- Mỗi hàng bài làm có thêm nút icon thùng rác 60×60, cùng chiều cao với "Xem kết quả" / "Làm lại". Màu lấy từ biến thể **Danger** của hệ thống nút: nền `#FDE2E2`, viền `#F3C7C7`, icon `#B91C1C`. Có tooltip "Xóa bài làm" khi hover.
- Để vừa hàng (bề rộng cố định 1265): hai nút cũ thu từ 171 xuống 150px, khoảng cách cột từ 79 xuống 36.
- API: `DELETE /me/attempts/{id}` (xóa mềm; tệp ghi âm/ảnh/bài viết xóa vĩnh viễn sau 30 ngày).

### MD09 · Xác nhận xóa bài làm — node `2014:535`
Nhân bản MD-04 (cùng kiểu modal xác nhận). Tiêu đề "Xóa bài làm này?", mô tả tên đề, ngày làm, band và hậu quả. Nút "Hủy" (Secondary) và "Xóa bài làm" (Danger).
Sau khi xóa: toast "✓ Đã xóa bài làm khỏi lịch sử" (node `2014:543`).

### SCR44 · Trang chủ (đã đăng nhập) — node `2024:397`
Ghép hoàn toàn từ khối gốc, chỉ thay chữ:

| Khối | Nguồn |
|---|---|
| Khung, header, banner hero, tiêu đề mục, 3 thẻ đề | SCR21 |
| 3 thẻ Tổng bài / Điểm TB / Điểm cao nhất | SCR33 |
| "Gợi ý luyện tập", "Mục tiêu của bạn" | SCR24 |
| Thẻ khóa học | SCR35 |

Header kiểu A đã duyệt, mục "Trang chủ" đang chọn. Liên kết:
- Hero → Thi thử.
- Gợi ý → làm Writing.
- Mục tiêu → SCR10.
- Đề → SCR22.
- Khóa học → SCR36.

Đây là **trang đích sau đăng nhập và sau SCR06**. Mục "Trang chủ" trên header mọi màn người học trỏ về đây.

### SCR-18 · Lời mời kết bạn · Đã gửi — node `2024:672`
Nhân bản SCR-18. Gạch chân và kiểu chữ "đang chọn" chuyển sang tab "Đã gửi (1)" theo đúng cấu trúc tab gốc. Một hàng lời mời đã gửi, bỏ nút "Chấp nhận", và nút `btn-tu-choi` gốc đổi thành **"Thu hồi"** → MD-08 → "Thu hồi" quay về tab này.

## Màn còn thiếu
- Admin "Tổng quan".
- Màn chọn lịch cho bộ lọc thời gian SCR33.

## Đợt 3 (vòng 3)
Các màn DD08–DD10, MD06b, MD10, MD11, MD13, MD14, SCR37b, SCR40a–c, SCR45, SCR46, mobile M01–M03 và quy tắc đồng bộ mobile được mô tả ở [`06-round3-decisions.md`](06-round3-decisions.md).
