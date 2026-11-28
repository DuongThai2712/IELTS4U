# Rà soát tổng thể: còn thiếu và mâu thuẫn (28/11/2026)

> **Cập nhật vòng 3:** X1–X7 đã chốt và áp dụng. X8, X9 đã giải thích và chỉ vị trí. G1–G8 đã có bản nháp. Toàn bộ mục C đã nối luồng. Chi tiết và câu hỏi còn mở (Q1–Q8) xem [`06-round3-decisions.md`](06-round3-decisions.md).

Phạm vi đối chiếu: `CLAUDE.md` (hướng dẫn IS207) ↔ Figma (màn gốc và bản nháp SCR33-nháp, SCR38–SCR44, tab Đã gửi) ↔ `02-api-specification.md` ↔ luồng prototype (`04`).
Mức độ: 🔴 cần quyết trước khi code · 🟠 thiếu màn hoặc thiếu luồng · 🟡 nhỏ.

## A. Mâu thuẫn còn tồn tại (cần chủ dự án quyết)

| ID | Mức | Mâu thuẫn | Phương án đề xuất |
|---|---|---|---|
| X1 | 🔴 | **Giới hạn 1 thiết bị** (quyết định #5) ↔ SCR11 gốc hiển thị 3 thiết bị và có MD01 "Đăng xuất tất cả thiết bị khác". Với 1 thiết bị thì màn này và MD01 không bao giờ xảy ra | (a) Bỏ frame SCR11 nhiều thiết bị và MD01, chỉ giữ "Chỉ có thiết bị này" + lịch sử đăng nhập; hoặc (b) giữ SCR11 làm danh sách *lịch sử* đăng nhập |
| X2 | 🔴 | **Header người học có 2 kiểu trong file gốc.** Kiểu A (27 màn, đã duyệt, thêm Diễn đàn) ↔ kiểu B (Bạn bè, Tìm bạn, Lời mời, Hộp thư, Chat, Thông báo, Đóng góp của tôi, SCR29, SCR30). Kiểu B **không có** "Diễn đàn", **có** mục "A-IELTS" chưa rõ nghĩa. Quyết định "header mới cho mọi màn người học" mâu thuẫn với "đồng bộ đúng như chúng tôi làm" ở các màn kiểu B | (a) Khi code, mọi màn người học dùng kiểu A (đã duyệt); hoặc (b) giữ kiểu B cho nhóm màn trên. Đồng thời cần giải thích "A-IELTS" là gì |
| X3 | 🔴 | **Kiểm duyệt nội dung do Mod/Admin tạo.** Khóa học: Mod/Admin tạo **không cần duyệt** (vòng 2 #1). Đề thi / câu hỏi / bài mẫu: API đang giả định "Moderator không tự duyệt nội dung của mình" → **không nhất quán** | (a) Mọi nội dung Mod/Admin tạo đều xuất bản thẳng; hoặc (b) chỉ khóa học thẳng, còn đề thi/câu hỏi/bài mẫu vẫn cần một Mod khác duyệt |
| X4 | 🟠 | **Speaking:** quyết định #8 là "câu hỏi ghi sẵn, ghi âm rồi nộp" ↔ chữ trên SCR22 Speak: "Waiting room", "The examiner has entered the meeting", "Ảnh người phỏng vấn giả lập" (gợi ý giám khảo trực tiếp) | Giữ bố cục nhưng sửa chữ khi code (ví dụ "Chuẩn bị phòng thi", không nhắc "examiner entered the meeting"), hoặc giữ nguyên chữ như mô phỏng |
| X5 | 🔴 | **Giao diện điện thoại:** quyết định "web điện thoại dùng sidebar thu gọn" ↔ Figma **không có màn mobile nào** (chỉ khung AI Assistant 380px). Yêu cầu #1 "giống hệt Figma" không áp được cho mobile | (a) Dựng bản nháp mobile cho các màn chính để duyệt; hoặc (b) chấp nhận tự suy ra mobile theo quy tắc đồng bộ (cùng text style, màu, khối) |
| X6 | 🟠 | **"Rút" nội dung** (hướng dẫn M2) ↔ "Đóng góp của tôi" gốc: hàng "Chờ duyệt" **không có nút nào**, nên không rút được | Thêm nút "Rút về nháp" cho hàng Chờ duyệt (bản nháp) |
| X7 | 🟠 | **Contributor tạo khóa học** (vòng 2 #1) ↔ SCR29 "Loại tài liệu" chỉ có Đề thi / Câu hỏi / Bài đăng / Bài mẫu, và không có lối vào SCR40 cho Contributor | Thêm lựa chọn "Khóa học" ở SCR29 → mở SCR40 (chế độ Contributor) |
| X8 | 🟡 | Trong file vẫn còn **2 bộ modal duyệt/từ chối** (MD-03/MD-07 cũ và SCR32). Tài liệu đã chọn SCR32; MD-03/MD-07 hiện không có lối vào | Xác nhận bỏ MD-03/MD-07 |
| X9 | 🟡 | **Bài đăng/Forum:** màn admin "Bài đăng" chỉ có chuyên mục Thông báo / Mẹo học / Tin tức và trạng thái Nháp / Đã lên lịch / Đã đăng. Chuyên mục "Thảo luận" cho bài của Contributor là **giả định** của tôi | Xác nhận chuyên mục cho bài của Contributor |

## B. Màn còn thiếu (chức năng có trong hướng dẫn/API nhưng chưa có giao diện)

| ID | Mức | Thiếu | Liên quan |
|---|---|---|---|
| G1 | 🔴 | **Menu tài khoản / Đăng xuất**: avatar ở header chưa có menu, nên **không có chỗ nào để tự đăng xuất** | M7, `POST /auth/logout` |
| G2 | 🟠 | **Modal báo cáo vi phạm** phía người học (nút "Báo cáo" ở SCR-16, SCR42) | `POST /reports` |
| G3 | 🟠 | **Danh sách quản lý khóa học** cho Mod/Admin (tìm, sửa, **xóa khóa học**). SCR40 không có nút xóa khóa học | M2 "xóa khóa học" |
| G4 | 🟠 | Trình soạn bài **Video / Bài đọc / Bài tập** (SCR40 mới thể hiện Flashcard và tải video) | M2 "bài giảng, video" |
| G5 | 🟠 | **Admin "Tổng quan"** | Header admin |
| G6 | 🟡 | Màn chọn lịch cho bộ lọc thời gian SCR33 (đang trỏ vào khung ghi chú) | |
| G7 | 🟡 | UI chấm sao đề thi (đề hiển thị "4.5 (1,000 votes)" nhưng chưa có chỗ chấm) | `PUT /exams/{id}/my-rating` |
| G8 | 🟡 | Lối vào riêng cho "SCR25 – kết quả sau khi luyện tập" (MD06 dùng chung luôn dẫn tới SCR34) | |

## C. Nút đã có trên màn nhưng chưa nối luồng (có thể nối ngay, không cần màn mới)

- MD06 Cắt ảnh: Xác nhận / Hủy → đóng.
- SCR-17 Tìm bạn: Nhắn tin → Chat; Thu hồi → MD-08; Phản hồi lời mời → SCR-18. "Tìm" ở trạng thái chưa tìm → SCR-17 có kết quả.
- SCR-18: Chấp nhận → Bạn bè.
- SCR36 / SCR43: "Bài tiếp theo".
- SCR41 "+ Đăng bài" → SCR29. SCR42 "Kết bạn".
- MD05 "Thay đổi chưa lưu" chưa có lối vào.

Các nút lọc (Tất cả / Listening…), "Xuất báo cáo" (tải tệp) và các nút "Lưu" là thao tác trong trang, không cần nối sang màn khác.

## D. Đối chiếu tài liệu API
- API đã phản ánh đủ các quyết định vòng 1–2 và giả định ở mục 12.2. Điểm cần sửa khi X1/X3 được quyết:
  - `GET /me/sessions` và `DELETE /me/sessions?scope=others` (X1).
  - Quy tắc "Moderator không tự duyệt" ở mục 2 (X3).
