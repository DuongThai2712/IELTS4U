# Màn hình bổ sung (BẢN NHÁP) trên Figma

- Ngày: 28/11/2026
- Vị trí: file Figma `07CDt4E9v9Rog9ki0p1mU6`, Page 1, section **"[BẢN NHÁP – Claude] Màn bổ sung chờ chủ dự án duyệt"** (node `2004:371`), nằm bên phải mọi frame hiện có.
- Cách dựng: **nhân bản khung SCR27** (header "Quản trị", nền `#F7F0DD`, font Be Vietnam Pro), rồi thay phần nội dung. Nút dùng instance của component `Button` (`46:269`). Màu lấy đúng bảng màu trong file: chính `#C47F2C`, viền `#F2C282`, chữ phụ `#8A8980`.
- Trạng thái: **chờ chủ dự án duyệt**. Chưa được coi là thiết kế chuẩn để code cho tới khi được duyệt.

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

## Màn còn thiếu (chưa dựng, chờ chủ dự án đồng ý)
- Quản lý khóa học / bài giảng / video / flashcard (Mod/Admin tạo trực tiếp, Contributor tạo rồi gửi duyệt).
- Danh sách, chi tiết bài đăng (Forum) kèm bình luận phía người học.
- Màn học flashcard.
- Nút "Xóa" bài làm ở SCR33.
