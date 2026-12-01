# Luồng prototype (Figma) — kiểm tra & kéo luồng

- Ngày: 28/11/2026 · File Figma `07CDt4E9v9Rog9ki0p1mU6`, Page 1.
- Cách làm: rà toàn bộ reaction (liên kết prototype) trên 140 frame, sửa các liên kết sai, rồi gắn liên kết theo **nhãn nút / chữ** trên từng màn (không thêm hay xóa layer nào).

## 1. Trước và sau

| | Trước | Sau |
|---|---|---|
| Frame có liên kết | 34 / 140 | **120 / 140** (20 frame còn lại là dropdown, component, bảng màu, ghi chú — không cần liên kết) |
| Tổng liên kết | 71 (đa số là đổi trạng thái ô nhập) | **767** |
| Điểm bắt đầu luồng | 2 (Dashboard, Hồ sơ — không theo hành trình người dùng) | **11** (bảng mục 2) |

## 2. Điểm bắt đầu luồng (Flow starting points)

| # | Tên luồng | Bắt đầu tại |
|---|---|---|
| 1 | Khách → Đăng ký / Đăng nhập | **SCR01** (vòng 6: đã bỏ "Trang chủ · Chưa đăng nhập") |
| 1b | Người học đã đăng nhập – Trang chủ | SCR44 (bản nháp) |
| 2 | Quên mật khẩu | SCR07 |
| 3 | Thi thử → Nộp bài → Kết quả | SCR21 |
| 4 | Khóa học → Bài học → Flashcard | SCR35 |
| 5 | Diễn đàn | SCR41 (bản nháp) |
| 6 | Bạn bè & nhắn tin | SCR-16 |
| 7 | Tài khoản, mục tiêu, bảo mật, dashboard | SCR09 |
| 8 | Contributor – đóng góp nội dung | Đóng góp của tôi |
| 9 | Moderator – kiểm duyệt | SCR-14 |
| 10 | Admin – người dùng, báo cáo, cài đặt | SCR12 |

## 3. Liên kết chung trên mọi màn
- **Header người học:** Khóa học, Diễn đàn, Thi thử, Lịch sử, Bạn bè, Tài khoản, Đóng góp của tôi → màn tương ứng. Chuông → Thông báo (61 màn).
- **Header quản trị:** Bài thi → SCR27, Người dùng → SCR12, Nội dung → SCR-14, Báo cáo → SCR28, Cài đặt → SCR39, "Giao diện người học" → SCR21.
- **Nút trợ lý AI:** mở popup AI Assistant (47 màn), cùng vị trí với liên kết gốc ở SCR09. Nút đóng của AI Assistant → **Đóng popup** (trước đây điều hướng sang SCR09).

## 4. Các luồng chi tiết

**Xác thực:** Trang chủ khách / SCR01 → SCR02 Đăng nhập → (nút Đăng nhập) Loading → *(sau 1,5 giây)* **SCR44 Trang chủ**. SCR02 ↔ SCR03 Đăng ký → SCR04 Kiểm tra email → Gửi lại (đếm ngược) / Đổi email / Quay lại. EM01 "Xác thực email" → SCR05 Thành công → *(3 giây hoặc Tiếp tục)* SCR06 Mục tiêu → Bắt đầu / Bỏ qua. SCR05 Thất bại → gửi lại. SCR02 "Chưa xác thực" → Gửi lại email.

**Quên mật khẩu:** SCR07 → Gửi liên kết → Đã gửi → Quay lại đăng nhập. EM02 → SCR08 → Đặt lại → SCR02. SCR08 hết hạn → Yêu cầu liên kết mới → SCR07.

**Tài khoản:** 4 tab Hồ sơ / Mục tiêu / Bảo mật & thiết bị / Dashboard nối chéo nhau. Đổi ảnh → MD06. Lưu → "Lưu thành công". SCR11: Đăng xuất 1 thiết bị → MD02 → MD03 loading → SCR11. Đăng xuất tất cả → MD01 → "Chỉ có thiết bị này". Hủy → đóng. Dashboard: Chỉnh sửa mục tiêu → SCR10. Gợi ý luyện tập → SCR22 Writing.

**Thi thử:** SCR21 → thẻ đề → SCR22 tổng quan → popup chọn chế độ (Lis/Read/Wri/Speak) → "Bắt đầu ngay" → màn làm bài tương ứng. Full test → MD04 → Xác nhận → Listening. Submit → MD05 → "Tiếp tục làm bài" (đóng) / "Xác nhận nộp bài" → MD06 → Xem kết quả (SCR34) hoặc Quay về danh sách đề. Speaking: kiểm tra thiết bị → *(3 giây)* giám khảo vào → I'M READY → Part 1 → Part 2 → Part 3 → MD05. SCR34: "Xem chi tiết →" từng kỹ năng → SCR25 (L/R, Writing 2 task, Speaking 3 part). SCR33: Xem kết quả / Làm lại / **Xóa → MD09** (bản nháp).

**Khóa học:** SCR35 → Khám phá → chi tiết khóa (3 tab Giới thiệu / Nội dung / Đánh giá) → Khám phá → SCR36 bài học → Bài 3 → **SCR43 Flashcard**. Viết bài đánh giá → SCR37. Các nút "← Quay lại".

**Diễn đàn:** SCR41 → bài đăng → SCR42 → ← Quay lại diễn đàn.

**Bạn bè & nhắn tin:** tab Bạn bè / Tìm bạn / Lời mời (Đã nhận) nối chéo. Nhắn tin → SCR-20. Hủy kết bạn → MD-04 → Đóng / Hủy kết bạn → SCR-20 chỉ đọc. Hộp thư → hội thoại. Hộp thư rỗng → Xem bạn bè.

**Moderator:** SCR-14 → Xem xét → SCR-15 → Duyệt / Từ chối (modal SCR32) → hàng chờ. Tab Hàng chờ / Thư viện / Bài đăng / Báo cáo vi phạm nối chéo. SCR38 Duyệt & xuất bản → hàng chờ.

**Admin:** SCR12 → Xem → SCR13 → Lưu vai trò → MD2 → Xác nhận / Hủy. SCR28 tab Hệ thống / Nội dung đóng góp / Nhật ký nối chéo.

**Contributor:** Đóng góp của tôi → Thêm tài liệu (SCR29) / Sửa, Sửa ngay (SCR30) / Xóa (SCR31). SCR29 Hủy / Lưu nháp / Gửi duyệt → danh sách. SCR30 Gửi duyệt lại / Xóa tài liệu.

## 5. Liên kết sai đã sửa
| Màn | Trước | Sau |
|---|---|---|
| SCR35 – thẻ khóa học "Khám phá →" | → SCR21 Danh sách đề thi | → Chi tiết khóa học |
| SCR35 chi tiết (3 tab) – "Khám phá →" | → SCR21 | → SCR36 Bài học |
| SCR24 Dashboard – "Gợi ý luyện tập" | → Frame 247 (khung ghi chú) | → SCR22 Writing |
| Popup chọn chế độ ×4, MD04 – nút X | Điều hướng về SCR22 | Đóng popup |
| AI Assistant – nút đóng | Điều hướng sang SCR09 | Đóng popup |

## 6. ⚠️ Lỗ hổng thiết kế phát hiện khi kéo luồng (cần chủ dự án quyết)
1. ~~Không có "Trang chủ" sau khi đăng nhập~~ → **đã giải quyết** bằng SCR44. Đăng nhập, SCR06 và mục "Trang chủ" ở header đều trỏ về SCR44.
2. ~~SCR-18 không có tab "Đã gửi"~~ → **đã giải quyết** bằng bản nháp tab Đã gửi. Tab "Đã gửi (1)" ở SCR-18 → tab mới → "Thu hồi" → MD-08.
3. ~~Admin "Tổng quan" không có màn~~ → **đã giải quyết (vòng 3)** bằng SCR46.
4. ~~Bộ lọc thời gian SCR33 trỏ vào khung ghi chú~~ → **đã giải quyết (vòng 3)** bằng DD08.
5. **(Vòng 3: đã có MD06b cho chế độ Luyện tập, xem `06` Q5)** MD06 (Nộp bài thành công) dùng chung cho mọi kiểu nộp nên luôn đi tới SCR34. Màn "SCR25 – kết quả sau khi luyện tập" (Writing practice) chưa có điểm vào riêng.
6. ~~Icon tin nhắn chưa nối~~ → **đã giải quyết (vòng 3)**: header A có icon tin nhắn → SCR-19.
7. Nền mờ phía sau các popup mới (MD09, MD-04…): Plugin API không chỉnh được thuộc tính "overlay background", nên nếu muốn có nền mờ thì cần bật thủ công trong Figma.

Các liên kết trỏ về chính màn đang đứng (ví dụ tab "Hồ sơ" trên màn Hồ sơ) bị Figma từ chối và được bỏ qua. Điều này đúng, vì tab đang chọn không cần liên kết.

## 7. Vòng 3
Các liên kết mới (menu tài khoản, Tổng quan, menu Nội dung, quản lý khóa học, trình soạn bài, lịch, đánh giá đề, báo cáo vi phạm, rút về nháp, mobile và mục C của `05`) được liệt kê ở [`06-round3-decisions.md`](06-round3-decisions.md) mục 7.
