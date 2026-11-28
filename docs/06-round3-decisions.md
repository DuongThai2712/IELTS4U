# Vòng 3: áp dụng quyết định X1–X9, dựng màn thiếu G1–G8, mobile, nối luồng (28/11/2026)

Nguồn quyết định: trả lời của chủ dự án cho `05-gap-audit.md`.
Mọi màn mới nằm trong section Figma **`[BẢN NHÁP – Claude] Đợt 3 · Màn thiếu G1–G8, X6, X7 (chờ duyệt)`** (node `2029:1715`).
Theo `feedback` đã lưu, các màn được **clone từ khối có sẵn** của nhóm, chỉ đổi chữ. Không tự đặt cỡ chữ hay màu mới.

## 1. Quyết định và việc đã làm

| ID | Chủ dự án chốt | Đã làm trên Figma | Đã sửa tài liệu |
|---|---|---|---|
| X1 | Tối đa **3 thiết bị**. SCR11 giữ danh sách (phương án b) | SCR11 (`142:1736`): đổi dòng mô tả thành "Tối đa 3 thiết bị (đang dùng 3/3). Đăng nhập trên thiết bị thứ 4 sẽ tự đăng xuất phiên cũ nhất." MD01–MD03 giữ nguyên | `02` mục 3.2, 3.6, 3.7, 11.2, 12.4: `max_sessions_per_user = 3`, **thiết bị thứ 4 đá phiên cũ nhất** |
| X2 | Dùng **kiểu A**. "A-IELTS" là chatbot AI → nút góc dưới phải | Xem mục 2 | — |
| X3 | Nội dung do Mod tạo **phải được Admin duyệt** | SCR45 ghi rõ quy tắc ở dòng mô tả | `02` mục 2 (ma trận duyệt), 6.4 (phạm vi hàng chờ), 7.3 |
| X4 | Câu hỏi ghi sẵn **hoặc** Speaking trực tiếp với Examiner nếu có | Giữ nguyên chữ "Waiting room / examiner…" vì đúng với chế độ trực tiếp | `02` mục 4.4: `speaking_mode: RECORDED \| LIVE_EXAMINER`. **Còn câu hỏi mở Q1** |
| X5 | Suy quy tắc rồi dựng nháp mobile | Xem mục 4 | — |
| X6 | "Rút về Nháp" | Nút **"Rút về nháp"** trên dòng "Chờ duyệt" (Đóng góp của tôi `384:362`) → **MD13** xác nhận | `02` mục 6.2 |
| X7 | Thêm loại khóa học | SCR29 (`391:548`): chip **"Khóa học"** cạnh "Bài mẫu" → mở SCR40 | `02` mục 7.3 |
| X8 | Cần giải thích | Xem mục 5 | — |
| X9 | Cần chỉ vị trí | Xem mục 6 | — |

## 2. Header kiểu A cho mọi màn người học (X2)

**15 màn đổi từ kiểu B sang kiểu A:**

| Nhóm | Màn |
|---|---|
| Bạn bè | SCR-16 ×2, SCR-17 ×2, SCR-18 ×2, SCR-18 Đã gửi |
| Hộp thư, chat, thông báo | SCR-19 ×2, SCR-20 ×2, Thông báo |
| Contributor | Đóng góp của tôi, SCR29, SCR30 |

Cách làm:
- Xóa khung "Điều hướng quản trị". Đẩy nội dung xuống 52px (header A cao 123px, B cao 72px). Tăng chiều cao frame tương ứng.
- Clone khối header từ SCR44: logo IELTS4U, `Frame 47` (Bold 25, 887px, space-between), `Line 38`, chuông, avatar.
- Mục đang chọn màu đen, gạch chân đặt tại `nav.x + item.x`. Các mục khác màu xám `#857B7B`.
- Màn Hộp thư/Chat/Thông báo không có mục tương ứng trên thanh điều hướng nên ẩn gạch chân.
- Đóng góp của tôi, SCR29, SCR30 dùng "Tài khoản" làm mục đang chọn.
- 3 màn Contributor là frame auto-layout dọc. Header được đặt `ABSOLUTE` và `paddingTop = 123`.

**Icon tin nhắn:** header A gốc **không có lối vào Hộp thư**. Đã clone icon tin nhắn và badge từ header B, đặt cạnh chuông, nối tới SCR-19.

**Ô tìm kiếm:** đã bỏ icon tìm kiếm khỏi 15 màn chuyển đổi, vì nó nằm đè lên chữ "Tài khoản" của thanh điều hướng mới. Xem Q4.

**"A-IELTS":** không còn trên thanh điều hướng. Màn nào chưa có nút chatbot nổi thì được thêm bản clone của nút robot (`Group 87`) ở góc dưới phải, nối tới overlay AI Assistant `479:636`.

**27 màn kiểu A gốc** vẫn còn logo "SUMMER BAND" và không có "Diễn đàn". Đã thay bằng header đã duyệt (logo IELTS4U + Diễn đàn + icon tin nhắn) và sửa mục đang chọn:

| Mục đang chọn | Màn |
|---|---|
| Khóa học | SCR35–37 |
| Thi thử | SCR21, SCR22 |
| Lịch sử | SCR33, SCR34, SCR25 |
| Tài khoản | SCR09–11, SCR24 |

Màn quản trị giữ **kiểu B** (đã chốt ở vòng 2).

## 3. Màn mới (bản nháp)

| Mã | Node | Nội dung | Clone từ |
|---|---|---|---|
| **DD09** Menu tài khoản (G1) | `2038:610` | Hồ sơ cá nhân · Mục tiêu học tập · Bảo mật & thiết bị · Đóng góp của tôi · **Đăng xuất** (đỏ) | menu "⋯" SCR-16 |
| **MD10** Xác nhận đăng xuất (G1) | `2029:1722` | "Đăng xuất khỏi IELTS4U?" · Ở lại / Đăng xuất → SCR02 | MD-04 |
| **MD11** Báo cáo vi phạm (G2) | `2029:1736` | Ngữ cảnh bài/người bị báo cáo, 5 lý do, mô tả thêm, Hủy / Gửi báo cáo | SCR32 Từ chối |
| **SCR45** Quản lý khóa học (G3) | `2029:1827` | KPI, tab trạng thái, bộ lọc, bảng khóa học (Sửa / Xóa), "+ Tạo khóa học". Header admin "Nội dung" | Đóng góp của tôi + header SCR40 |
| **MD14** Xóa khóa học (G3) | `2029:1804` | Xác nhận mạnh (checkbox) | SCR31 |
| **SCR40a / 40b / 40c** (G4) | `2029:2400` / `2673` / `2946` | Soạn bài **Video** (mô tả, phụ đề, tải video) · **Bài đọc** (nội dung, thời gian đọc) · **Bài tập** (bảng câu hỏi / đáp án, nhập CSV) | SCR40 |
| **SCR46** Tổng quan admin (G5) | `2029:3211` | KPI hôm nay, biểu đồ, chấm AI, top 5, **Việc cần xử lý** | SCR28 |
| **DD08** Chọn khoảng thời gian (G6) | `2038:702` | Lịch tháng, chọn khoảng, Hủy / Áp dụng. Text style Caption/Label, nút Button S | Kiểu thẻ của DD07 |
| **SCR37b** Đánh giá đề thi (G7) | `2029:3710` | 5 sao + nhận xét + **Gửi đánh giá** | SCR37 |
| Nút "★ Đánh giá đề thi" (G7) | `2033:643` trên SCR34 | Lối vào SCR37b | Button Secondary M |
| **MD06b** Nộp bài thành công – Luyện tập (G8) | `2033:437` | "Xem kết quả" → SCR25 "kết quả sau khi luyện tập" (`302:777`) | MD06 |
| **MD13** Rút về Nháp (X6) | `2029:1729` | Xác nhận rút | MD-04 |
| **DD10** Menu Nội dung (admin) | `2038:656` | Hàng chờ duyệt · Thư viện nội dung · Quản lý khóa học · Báo cáo vi phạm · Soạn đề thi | DD09 |

Ngoài section nháp:
- SCR37 gốc (`465:537`) thiếu nút gửi. Đã thêm "Gửi đánh giá" (`2029:3763`).
- Nút robot ở SCR37 và SCR37b được dời xuống để không đè lên nút gửi.

## 4. Mobile (X5)

**Quy tắc suy ra từ desktop** (bắt buộc cho mọi màn mobile sau này):

| Hạng mục | Quy tắc |
|---|---|
| Khung | 390px (iPhone 14). Lề 16px. Nền `#F7F0DF` như desktop |
| Thanh trên | Cao 72px: ☰ · logo IELTS4U (scale 0.6) · tin nhắn + badge · chuông · avatar. Đường kẻ dưới màu `#E1B16E` |
| Sidebar thu gọn | Rộng 300px, nền `#F7F0DF`, bóng đổ. Các mục điều hướng **clone đúng chữ Bold 25 của desktop**. Mục đang chọn chữ đen trên chip `#EFE2CF`, mục khác xám `#857B7B`. Thêm Tin nhắn, Thông báo; "Đăng xuất" đỏ ở đáy. Lớp phủ đen 40% |
| Typography | Giữ nguyên 7 text style của file. Tiêu đề Heading2 32 được phép xuống dòng, không thu nhỏ chữ |
| Khối | Clone khối desktop: thẻ KPI 363px, thẻ đề thi 324px, ô tìm kiếm co về 358px, nút lọc 114px. Xếp **1 cột** theo thứ tự desktop đọc từ trái sang phải |
| Chatbot | Nút robot nổi góc dưới phải, giống desktop |

**Màn đã dựng:**

| Mã | Node | Màn |
|---|---|---|
| M01 | `2031:423` | Trang chủ |
| M02 | `2031:686` | Sidebar (khung riêng) |
| M02b | `2031:716` | Trang chủ khi sidebar mở |
| M03 | `2031:564` | Thi thử – danh sách đề |

Các màn mobile khác áp dụng cùng quy tắc khi code. Nếu chủ dự án muốn duyệt từng màn thì dựng thêm.

## 5. Giải thích X8 (MD-03 / MD-07 và SCR32)

Trong file có **hai bộ modal cùng làm một việc**: Mod duyệt hoặc từ chối một nội dung trong hàng chờ.

| | Bộ cũ | Bộ mới |
|---|---|---|
| Từ chối | **MD-03** `145:604`: 5 lý do nhanh (Sai nội dung, Trùng lặp, Vi phạm bản quyền, Chất lượng thấp, Khác) + ô lý do ≥ 10 ký tự | **SCR32 Từ chối** `397:1202`: thẻ tài liệu, lý do chính dạng radio, nhận xét bắt buộc |
| Duyệt | **MD-07** `145:623`: chỉ có câu "Duyệt và xuất bản nội dung này?" + Hủy / Xác nhận | **SCR32 Phê duyệt** `397:1298`: thẻ tài liệu, **Hiển thị ngay / Lên lịch hiển thị**, ghi chú cho người đóng góp |

- Nút Duyệt/Từ chối ở SCR-15 (`145:453`) đang trỏ tới **bộ SCR32**, nên MD-03/MD-07 không còn màn nào mở tới (mồ côi).
- API (`02` mục 6.4) theo SCR32 vì bộ này đủ hơn, có "Lên lịch hiển thị". Danh sách lý do là hợp của cả hai.

**Cần chủ dự án chọn:**
- (a) Xóa MD-03/MD-07 khỏi file.
- (b) Giữ lại nhưng đánh dấu "không dùng".
- (c) Dùng lại MD-03/MD-07 thay cho SCR32. Khi đó sẽ mất tính năng lên lịch hiển thị.

## 6. Vị trí X9 (chuyên mục "Thảo luận")

| Node | Màn | Vị trí |
|---|---|---|
| `I2009:388` | SCR41 Diễn đàn – danh sách (`2008:781`) | Chip lọc "Thảo luận" trên hàng chuyên mục |
| `2009:432` | SCR41 | Nhãn "Thảo luận" trên thẻ bài đăng |
| `2010:517` | SCR42 Chi tiết bài đăng (`2008:847`) | Nhãn chuyên mục cạnh tiêu đề |

So sánh: màn admin "Bài đăng" gốc (`364:6249`) chỉ có **Thông báo / Mẹo học / Tin tức**. "Thảo luận" là chuyên mục tôi thêm cho bài của Contributor. Cần chủ dự án xác nhận giữ, đổi tên hoặc dùng một trong ba chuyên mục cũ.

## 7. Nối luồng prototype (vòng 3)

Đã đặt **≈ 200 liên kết**. Liên kết tự trỏ về chính màn đang đứng bị Figma từ chối, đã bỏ qua.

**Tài khoản**
- Avatar trên **48 màn người học** và M01/M03 → overlay DD09.
- DD09: các mục → SCR09 / SCR10 / SCR11 / Đóng góp của tôi. "Đăng xuất" → MD10 (swap).
- MD10: "Đăng xuất" → SCR02.

**Admin**
- "Tổng quan" trên **22 màn admin** → SCR46.
- "Nội dung" → overlay DD10 → Hàng chờ / Thư viện / **SCR45** / Báo cáo vi phạm / SCR38.
- SCR45: Sửa và "+ Tạo khóa học" → SCR40. Xóa → MD14.
- SCR40 / 40a / 40b / 40c: bấm bài 1 / 2 / 3 / 4 chuyển giữa các trình soạn. Breadcrumb → SCR45.

**Lịch sử, kết quả, đánh giá**
- SCR33 (gốc và nháp) "Thời gian" → overlay DD08 (trước đây trỏ vào khung ghi chú).
- SCR34 "★ Đánh giá đề thi" → SCR37b → "Gửi đánh giá" / "← Quay lại" → SCR34.
- SCR37 "Gửi đánh giá" → tab Đánh giá của khóa học.
- MD06b: "Xem kết quả" → SCR25 luyện tập.

**Contributor**
- Đóng góp của tôi "Rút về nháp" → MD13.
- SCR29 chip "Khóa học" → SCR40.

**Báo cáo vi phạm**
- "Báo cáo" ở menu ⋯ SCR-16 → MD11.
- "Báo cáo" / "⚑ Báo cáo" ở SCR42 (4 chỗ) → MD11.

**Mục C của `05` (nút có sẵn chưa nối)**

| Màn | Nút → đích |
|---|---|
| MD06 Cắt ảnh | Xác nhận → SCR09 Lưu thành công · Hủy → SCR09 |
| MD05 | Ở lại → đóng · Bỏ thay đổi / Lưu và rời đi → SCR10. Lối vào: tab "Mục tiêu học tập" trên SCR09 – Lỗi khi lưu |
| SCR-17 | Nhắn tin → SCR-20 · Thu hồi → MD-08 · Phản hồi lời mời → SCR-18 · Kết bạn → SCR-18 Đã gửi · Tìm → SCR-17 |
| SCR-18 | Chấp nhận ×4 → SCR-16 |
| Bài học | SCR36 "Bài tiếp theo" → SCR43 · SCR43 "Bài tiếp theo" → nội dung bài học |
| Diễn đàn | SCR41 "+ Đăng bài" → SCR29 · SCR42 "Kết bạn" → SCR-18 Đã gửi |

**Mobile**
- ☰ → M02b.
- M02b: ✕ hoặc lớp phủ → M01. Các mục → M01 / M03 / màn desktop tương ứng. Đăng xuất → MD10.
- Chuông → Thông báo.

## 8. ⚠️ Câu hỏi còn mở: cần chủ dự án trả lời (theo yêu cầu #3)

| # | Câu hỏi | Đang tạm làm |
|---|---|---|
| Q1 | **Speaking trực tiếp với Examiner**: Examiner là ai? Không có trong danh sách tác nhân của hướng dẫn (Learner, Contributor, Admin/Mod, AI). Đặt lịch thế nào? Gọi video bằng công nghệ gì? Ai chấm điểm (Examiner hay AI)? | Chỉ khai báo `speaking_mode`. Chưa thiết kế API đặt lịch/phòng gọi |
| Q2 | Mục "Đóng góp của tôi" trong DD09 chỉ hiện với Contributor? | Chỉ hiện khi role ≥ CONTRIBUTOR |
| Q3 | ✅ **Đã chốt: header A** (vòng 4). Contributor soạn khóa học ở SCR40, nhưng SCR40 đang dùng **header admin** (kiểu B). Contributor có dùng header A ở màn này không? | Khi code: Contributor thấy SCR40 với header A |
| Q4 | Header A đã duyệt **không còn ô/icon tìm kiếm** (icon cũ nằm đè lên chữ "Tài khoản"). Có cần chỗ tìm kiếm trên header người học không? | Không có tìm kiếm toàn cục. Tìm kiếm nằm trong từng màn (SCR21, SCR35, SCR-17) |
| Q5 | **Kết quả chế độ Luyện tập**: prototype không rẽ nhánh được vì màn làm bài dùng chung. Đã tạo MD06b | Khi code: `attempt.mode = PRACTICE` → SCR25 luyện tập, ngược lại → SCR34 |
| Q6 | X8: chọn (a), (b) hoặc (c) | Dùng SCR32 |
| Q7 | X9: giữ "Thảo luận"? | Giữ |
| Q8 | Đã sửa trực tiếp lên màn gốc: thêm nút "Gửi đánh giá" ở SCR37, thay header ở 27 màn kiểu A gốc, đổi dòng mô tả SCR11. Có đồng ý không? | Đã áp dụng |

## 9. Giới hạn kỹ thuật
- Nền mờ sau overlay phải bật thủ công trong Figma (Plugin API không chỉnh được).
- Overlay dạng menu (DD09, DD10, DD08) đang hiện **giữa màn hình**. Muốn neo dưới avatar thì chỉnh "Overlay position → Manual" trong Figma.

---

## 10. Vòng 4 (28/11/2026): trả lời Q1–Q8, X8, X9

| Mục | Chủ dự án chốt | Đã làm |
|---|---|---|
| X8 | Theo chỉnh sửa của chủ dự án trên Figma | Trong file hiện tại, nút "Duyệt tài liệu" ở SCR32 (`Frame 424`) **dẫn tới MD-07** (`145:623`). Vậy luồng duyệt là: SCR-15 → SCR32 Phê duyệt (chọn hiển thị ngay hoặc lên lịch, ghi chú) → **MD-07 xác nhận lần cuối** → hàng chờ SCR-14. Đã nối nút "Hủy" của MD-07 về SCR-15. **MD-03 vẫn chưa có lối vào**: luồng từ chối đang dùng SCR32 Từ chối (xem Q10) |
| X9 | Giữ "Thảo luận" | `posts.category` gồm `ANNOUNCEMENT`, `TIPS`, `NEWS`, `DISCUSSION` (bài của Contributor) |
| Q1 | Cần vị trí chính xác, chủ dự án sẽ trả lời sau | Xem bảng dưới |
| Q2 | "Đóng góp của tôi" chỉ hiện bài của chính Contributor đó | Đúng với `GET /me/contributions` (luôn lọc theo người gọi, không nhận `user_id`). Mục này trong menu tài khoản chỉ hiện với role ≥ CONTRIBUTOR |
| Q3 | Header A | Bản **SCR40 · Contributor** (`2038:846`): header A, nút "Xuất bản" đổi thành **"Gửi duyệt"**, breadcrumb → Đóng góp của tôi. Chip "Khóa học" ở SCR29 → màn này |
| Q4 | Đã có menu tài khoản ở avatar → bỏ mục "Tài khoản" trên thanh điều hướng, thêm icon tìm kiếm | Xem chi tiết bên dưới bảng |
| Q5 | Đồng ý | `attempt.mode = PRACTICE` → SCR25 luyện tập (`302:777`), ngược lại → SCR34 |
| Q8 | Đồng ý thử | Giữ các chỉnh sửa trên màn gốc |
| Menu tài khoản | Chủ dự án báo menu hiện giữa màn hình và chữ tràn khỏi khung trắng | Xem chi tiết bên dưới bảng |

**Q4, thanh điều hướng mới:**
- Đã bỏ "Tài khoản" trên **48 màn người học** và trong sidebar mobile.
- Thanh điều hướng còn 6 mục: Trang chủ, Khóa học, Diễn đàn, Thi thử, Lịch sử, Bạn bè. Vẫn Bold 25, space-between, rộng 790px.
- Các màn trước đây chọn "Tài khoản" (SCR09–11, SCR24, Đóng góp của tôi, SCR29, SCR30) không còn mục được chọn, nên ẩn gạch chân.
- Khối "akar-icons--search 1" trong file thật ra chỉ là **hình chữ nhật xám giữ chỗ**, không phải icon. Đã thay bằng icon kính lúp nét mảnh như icon chuông, đặt tại x = 1117.
- Đã thêm icon tin nhắn cho SCR44, SCR41–43 và SCR33-nháp (trước đây thiếu).

**Menu tài khoản:**
- Dựng lại DD09, DD10 và DD08 trong khung overlay **Manual** (`2038:610`, `2038:656`, `2038:702`).
- Menu xổ ngay dưới nút bấm: DD09 canh phải theo avatar, cách 8px; DD10 dưới mục "Nội dung"; DD08 dưới bộ lọc "Thời gian".
- Khung tự co giãn theo số mục, nên 5 mục nằm gọn trong khung trắng.

### Vị trí Speaking trực tiếp với Examiner (Q1)
| Node | Màn | Nội dung |
|---|---|---|
| `232:1215`, `232:1217` | SCR22 Speak – Default (`228:1023`) | "Waiting room", "You are in the waiting room now. The examiner will enter the…" |
| `237:376`, `237:378` | SCR22 Speak – Đã check (`237:341`) | "Waiting room", "The examiner has entered the meeting. You are being connected…" |
| `237:517` | SCR22 Speak – Part 1 (`237:432`) | Khung "Ảnh người phỏng vấn giả lập" |
| `237:554` | SCR22 Speak – Part 2 (`237:535`) | Khung "Ảnh người phỏng vấn giả lập" |
| `237:633` | SCR22 Speak – Part 3 (`237:614`) | Khung "Ảnh người phỏng vấn giả lập" |

Câu hỏi cần trả lời: Examiner là ai (vai trò mới hay người thật bên ngoài)? Đặt lịch thế nào? Gọi video bằng gì? Ai chấm: Examiner hay AI?

### Câu hỏi mới
| # | Câu hỏi | Đang tạm làm |
|---|---|---|
| Q9 | ✅ **Chốt: tìm chung.** Bấm icon tìm kiếm thì mở gì? Tìm chung (đề thi, khóa học, bài đăng, người dùng) hay chỉ tìm đề thi? Figma chưa có màn kết quả tìm kiếm chung | Icon chưa nối luồng. Đề xuất: ô tìm kiếm xổ xuống, kết quả chia nhóm Đề thi / Khóa học / Diễn đàn / Người dùng |
| Q10 | MD-03 (Từ chối nội dung) vẫn không có màn nào mở tới. Giữ lại làm bước xác nhận sau SCR32 Từ chối (giống MD-07), hay bỏ? | Không thay đổi, chờ chủ dự án |
| Q11 | ✅ **Chốt: đồng ý.** Thanh trên mobile không còn chỗ cho icon tìm kiếm | Đề xuất: đặt ô tìm kiếm ở đầu sidebar mobile |

## 11. Vòng 5 (28/11/2026)

| Mục | Chủ dự án | Đã làm |
|---|---|---|
| Q9 | Tìm kiếm **chung** | Dựng **DD11 · Tìm kiếm chung** (`2040:437`), là overlay Manual xổ dưới icon kính lúp, canh phải, rộng 420px, cùng kiểu thẻ với DD09. Gồm ô nhập và 4 nhóm kết quả: Đề thi / Khóa học / Diễn đàn / Người dùng. Mỗi kết quả → màn chi tiết. "Xem thêm ›" → màn tìm kiếm riêng của module (SCR21 tìm thấy, SCR35, SCR41, SCR-17). Đã nối icon tìm kiếm trên 49 màn |
| Q11 | Đồng ý | Thêm ô "Tìm kiếm..." ở đầu sidebar mobile (M02, M02b), clone từ ô tìm kiếm SCR21. Chưa nối luồng vì chưa có màn kết quả tìm kiếm cho mobile |
| Q10 | Hỏi lại: SCR32 do Claude tự thêm hay đã có trước? | Xem giải thích bên dưới |

**Về Q10 (nguồn gốc SCR32):**
- SCR32 (`397:1202` Từ chối, `397:1298` Phê duyệt) **đã có sẵn trong file của nhóm** từ trước khi Claude chỉnh sửa Figma.
- Bằng chứng: báo cáo đối chiếu đầu tiên (`01`, mục B05, commit đầu) đã liệt kê SCR32 và MD-03/MD-07, trước mọi lần ghi lên Figma.
- ID dạng `397:…` thuộc dải ID của nhóm. Mọi frame do Claude tạo đều có ID từ `2004:…` trở đi và tên có chữ "BẢN NHÁP".
- Trong lịch sử phiên làm việc còn lưu được, không có thao tác nào của Claude đặt liên kết tới SCR32 hay tới MD-07.

API tìm kiếm chung (bổ sung vào `02`):
- `GET /search?q=&types=EXAM,COURSE,POST,USER&limit_per_type=3`, quyền U (vòng 8), `q` ≥ 2 ký tự.
- Trả `{EXAM: [...], COURSE: [...], POST: [...], USER: [...]}`. Nhóm USER chỉ trả khi đã đăng nhập và tuân theo quy tắc của `/users/search` (email phải trùng khớp hoàn toàn).
- Chỉ trả nội dung `APPROVED`/đã xuất bản. Giới hạn 30 lần/phút.
