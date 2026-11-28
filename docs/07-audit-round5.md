# Rà soát mâu thuẫn lần 2 (28/11/2026, sau vòng 3–5)

Phạm vi: toàn bộ 162 frame trên Figma, 1.192 liên kết prototype, tài liệu `01`–`06`.
Không xét MD-03 (chủ dự án sẽ xem sau).

## A. Kiểm tra tự động: đạt
- **0 liên kết hỏng**: không liên kết nào trỏ tới frame đã xóa.
- **50 màn người học** có header kiểu A với đủ các thành phần:
  - thanh điều hướng 6 mục, có Diễn đàn, không có Tài khoản;
  - icon tìm kiếm (→ DD11), tin nhắn (→ SCR-19), chuông, avatar (→ DD09);
  - nút chatbot nổi.
- Ngoại lệ duy nhất là SCR01 Onboarding (xem B2).
- Không còn chữ "A-IELTS" trên thanh điều hướng nào.

## B. Đã tự sửa (bản nháp của Claude chưa khớp quyết định đã chốt)

| # | Chỗ sai | Quyết định bị lệch | Đã sửa |
|---|---|---|---|
| 1 | SCR38 (Soạn đề – Moderator): nút "Duyệt & xuất bản" | X3: nội dung của Mod phải được Admin duyệt | Đổi thành **"Gửi Admin duyệt"**. Ghi chú: Admin soạn thì nút là "Xuất bản" |
| 2 | SCR40, 40a–c: "Moderator/Admin: thay đổi có hiệu lực khi bấm Xuất bản" | X3 | Đổi thành: "Admin: hiệu lực khi bấm Xuất bản. Moderator: nút cuối là 'Gửi duyệt', Admin duyệt…" |
| 3 | SCR40 Contributor: dòng mô tả vẫn là bản của Mod/Admin | X3, Q3 | Đổi thành: "Khóa học của bạn sẽ được Moderator/Admin duyệt… có thể 'Rút về nháp'" |
| 4 | SCR39 (Bảo mật hệ thống): "Số thiết bị tối đa = 1", "thiết bị mới đá phiên cũ" | X1: 3 thiết bị | Đổi thành **3**, "thiết bị thứ 4 sẽ tự đăng xuất phiên cũ nhất" |
| 5 | Prototype: SCR45 bị gắn nhầm tên luồng "8 · Contributor" (do nhân bản từ màn Đóng góp của tôi) | — | Đổi tên thành "11 · Mod/Admin – quản lý khóa học". Thêm luồng "12 · Mobile" |
| 6 | `01` (quyết định #5 và R1), `03` (quy tắc thanh điều hướng) còn nội dung cũ | X1, X3, X2, Q4 | Gạch bỏ và trỏ sang quyết định mới |

## C. ⚠️ Mâu thuẫn còn lại: cần chủ dự án quyết

| ID | Mức | Mâu thuẫn | Đề xuất |
|---|---|---|---|
| C1 | 🔴 | **Logo "SUMMER BAND" vẫn còn** ở header của toàn bộ màn admin (~20 màn), 9 màn làm bài SCR22, trang chủ khách `498:371`, và các bản nháp admin do Claude clone (SCR38–40, 45, 46). Quyết định #6 là "Dùng IELTS4U". Ngoài ra footer SCR01 có email `summer@gmail.com` | Thay logo admin bằng logo IELTS4U (bản thu nhỏ, giữ nhãn "QUẢN TRỊ"). Thay logo ở SCR22 và trang khách. Đổi email liên hệ |
| C2 | 🟠 | **Hai trang chủ cho khách**: SCR01 Onboarding (`58:158`, header kiểu A cũ, không màn nào dẫn tới) và "Trang chủ · Chưa đăng nhập" (`498:371`, là điểm bắt đầu luồng 1, header kiểu riêng có nút Đăng nhập/Đăng kí) | Dùng `498:371`. Đánh dấu SCR01 là bản cũ, hoặc cho biết SCR01 dùng vào lúc nào |
| C3 | 🟡 | **Dashboard tiến độ** chỉ vào được qua tab ở màn Hồ sơ. Mục "Tài khoản" đã bỏ, menu avatar không có Dashboard | Thêm "Dashboard tiến độ" vào menu avatar (DD09) |
| C4 | 🟡 | Mobile: icon tin nhắn và ô tìm kiếm trong sidebar chưa có màn đích (chưa có Hộp thư và kết quả tìm kiếm cho mobile) | Dựng thêm 2 màn mobile, hoặc để khi code tự suy theo quy tắc mobile |
| C5 | 🟠 | Q1, Speaking với Examiner: vẫn chờ chủ dự án (vị trí ở `06` mục 10) | — |
