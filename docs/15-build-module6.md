# 15 · Giai đoạn 5 — Module 6: Bạn bè, nhắn tin, thông báo, realtime

Nhánh code: `feature/system-build`, PR [DuongThai2712/IELTS4U#1](https://github.com/DuongThai2712/IELTS4U/pull/1). Tài liệu này tiếp nối [`14-build-module5.md`](14-build-module5.md).

> Trạng thái: **đang xây dựng**. Mục 1 là quyết định đã chốt. Các mục sau được bổ sung dần theo tiến độ.

## 1. Quyết định của chủ dự án (vòng 25, đồng ý cả 12 đề xuất)

Màn Figma liên quan:
- Bạn bè: SCR-16 Danh sách bạn (`116:728`) và bản trống (`116:953`); SCR-17 Tìm bạn (`116:826`) và bản chưa tìm (`116:904`); SCR-18 Lời mời kết bạn, Đã nhận (`132:294`, `132:362`) và Đã gửi (`2024:672`).
- Hộp thoại xác nhận: MD-04 Hủy kết bạn (`132:286`), MD-08 Thu hồi lời mời (`132:430`).
- Nhắn tin: SCR-19 Hộp thư (`132:446`) và bản rỗng (`132:520`); SCR-20 Khung chat, đủ trạng thái (`140:561`) và chỉ đọc (`140:671`).
- Thông báo: màn NT-01…NT-06 (`118:1085`).

| # | Vấn đề | Quyết định |
|---|---|---|
| 1 | Realtime (đặc tả: WebSocket) trong khi backend phải là PHP | **Laravel Reverb** (máy chủ WebSocket chính chủ của Laravel, viết bằng PHP). Khi chạy cần thêm tiến trình `php artisan reverb:start`. Web dùng `laravel-echo` + `pusher-js` (thư viện frontend). Mất kết nối thì web tự hỏi máy chủ mỗi 5 giây. |
| 2 | Mã hóa nội dung tin nhắn khi lưu | Làm. Hệ quả: ô tìm kiếm ở Hộp thoại chỉ tìm theo tên hoặc email người kia, không tìm theo nội dung tin. |
| 3 | Ai được nhắn tin (giả định A08) | **Chỉ bạn bè.** Hủy kết bạn thì hội thoại chuyển **chỉ đọc** (SCR-20 Chỉ-đọc). |
| 4 | "Xem hồ sơ" chưa có màn | Hộp thoại theo khung MD sẵn có: ảnh, tên, giới thiệu, band mục tiêu, streak, nút hành động theo quan hệ. **Không** hiện email. |
| 5 | "Báo cáo" trong menu "⋯" | Mở MD11 sẵn có, đối tượng là người dùng (USER). |
| 6 | Nút "Khác" và "Phản hồi lời mời" ở SCR-17 | "Khác" mở cùng menu với "⋯" của SCR-16 (Xem hồ sơ / Báo cáo / Hủy kết bạn). "Phản hồi lời mời" chuyển sang tab Lời mời → Đã nhận. |
| 7 | Online/Offline, streak | Online = đang kết nối realtime hoặc có hoạt động trong 2 phút gần nhất. **Chỉ bạn bè** thấy trạng thái này. Streak = số ngày liên tiếp (giờ VN) có nộp bài, hoàn thành bài học hoặc ôn flashcard. |
| 8 | Nút "+", 📎, 😊 ở ô soạn tin | 😊 mở bảng emoji. 📎 gửi tệp đính kèm (JPG/PNG/PDF, tối đa 10 MB, dùng cơ chế tải tệp sẵn có). "+" mở menu Gửi ảnh / Gửi tệp. |
| 9 | Thao tác trên từng tin nhắn | Di chuột lên tin hiện "⋯". Tin của mình: **Thu hồi**, sau đó hiện "Tin nhắn đã bị thu hồi". Tin của người kia: **Báo cáo** (loại MESSAGE còn chờ từ Module 2). "Gửi lại / Xóa" cho tin gửi lỗi làm đúng Figma. |
| 10 | Nút "⋯" trên đầu khung chat | Cùng menu Xem hồ sơ / Báo cáo / Hủy kết bạn. |
| 11 | Nhãn "NT-01…NT-06" trên màn Thông báo | **Ẩn** khi chạy thật (là mã chú thích của người thiết kế), giữ chấm cam báo chưa đọc. Bấm thông báo thì đánh dấu đã đọc và mở đúng màn liên quan. Chuông và biểu tượng tin nhắn trên header hiện số chưa đọc. |
| 12 | Loại thông báo bổ sung | Làm cả bốn loại, dùng kiểu thẻ của NT-04/05/06: bài đã chấm xong; có người trả lời bài đăng; cảnh báo nội dung (nối với "Cảnh báo người đăng" ở Báo cáo vi phạm — trước đây chỉ ghi nhật ký); nhắc học trong ứng dụng vào giờ đã đặt ở Mục tiêu học tập, chỉ khi hôm đó chưa học. |
