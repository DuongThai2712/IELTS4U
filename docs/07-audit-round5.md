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
| C5 | 🟠 | Q1, Speaking với Examiner → ✅ vòng 9: đã bỏ | — |

## D. Vòng 6 (28/11/2026): chủ dự án trả lời C1–C5

| ID | Chủ dự án | Đã làm |
|---|---|---|
| C1 | Đồng ý | Thay "SUMMER BAND" bằng **"IELTS4U"** ở 32 chỗ: header admin (giữ nhãn "QUẢN TRỊ"), SCR22, bản nháp admin. Email footer SCR01 đổi thành `hotro@ielts4u.vn` (giá trị giữ chỗ, chủ dự án thay email thật). **Không sửa** trang bộ nhận diện "Logo" (`2:30`), "Summer Band Button System" (`46:3`) và email mẫu trong các ô nhập ở SCR02/SCR03, vì đó là tài sản thiết kế và dữ liệu minh họa |
| C2 | Bỏ trang chủ chưa đăng nhập. SCR01 chỉ hiển thị khi chưa đăng nhập; đăng nhập xong mới vào trang chủ | **Đã xóa** frame "Trang chủ · Chưa đăng nhập" (`498:371`, khôi phục được bằng Version history của Figma). Luồng 1 bắt đầu từ **SCR01** (`58:158`). MD10 "Đăng xuất" → SCR01. Đăng nhập thành công → SCR44 (như cũ) |
| C3 | Thêm | Menu avatar DD09 có thêm **"Dashboard tiến độ"** → SCR24 (`278:1000`) |
| C4 | Thêm | **M04 · Hộp thư** (`2046:459`, clone tiêu đề, ô tìm và hàng hội thoại của SCR-19, bấm hàng → SCR-20). **M05 · Kết quả tìm kiếm chung** (`2046:518`, nội dung DD11 trải toàn màn). Nối: icon tin nhắn mobile → M04; ô tìm kiếm và "Tin nhắn" trong sidebar → M04/M05; avatar mobile → DD09 |
| C5 | Trả lời cùng MD-03 | Chờ |

Còn mở: **Q1** (Speaking với Examiner) và **MD-03**. Chủ dự án sẽ trả lời cùng lúc.

## E. Rà soát lần 3 (sau vòng 6)

**Kiểm tra tự động:**
- 163 frame, 1.205 liên kết, **0 liên kết hỏng**.
- **49/49** màn người học có header đúng chuẩn và avatar đã nối luồng.
- Không còn "A-IELTS", không còn chữ "1 thiết bị", không còn "không cần duyệt".

**Đã tự sửa:**
- SCR12 (2 frame) còn dòng "…người dùng Summer Band." → "…người dùng IELTS4U."
- `04`: luồng 1 bắt đầu từ SCR01.

**Frame không có liên kết tới:** là **trạng thái phụ** (lỗi, rỗng, hover, đang tải) hoặc biến thể. Đây là thông lệ thiết kế, không phải mâu thuẫn. Ngoại lệ:
- MD06b: rẽ nhánh theo `attempt.mode` khi code (Q5).
- M02 (khung sidebar riêng): bản dùng thật là M02b.
- MD-03: ✅ đã bỏ ở vòng 7.

**⚠️ Mâu thuẫn mới cần chủ dự án quyết:**

| ID | Mức | Mâu thuẫn | Phương án |
|---|---|---|---|
| E1 | 🟠 | Vòng 6 chốt "SCR01 chỉ hiển thị khi chưa đăng nhập". SCR01 chỉ có Đăng nhập / Đăng kí, **không có lối xem đề thi, khóa học, diễn đàn**. Trong khi đó API đang áp mục 12.2 #10 (C07): **khách xem được** danh sách và chi tiết đề, khóa học, bài đăng (quyền `G`) | (a) Khách **chỉ thấy SCR01**, mọi màn khác bắt đăng nhập → đổi quyền `G` thành `U` cho `/exams`, `/courses`, `/posts`, `/search`. Hoặc (b) giữ quyền xem cho khách → cần thêm lối vào (ví dụ các khối trên SCR01 bấm được, hoặc thanh điều hướng rút gọn cho khách) |

## F. Vòng 7 (28/11/2026)
- **MD-03 · Từ chối nội dung** (`145:604`): chủ dự án quyết **bỏ**. Đã xóa khỏi Figma (không màn nào trỏ tới, khôi phục được bằng Version history).
- Luồng kiểm duyệt cuối cùng:
  - Từ chối: SCR-15 → **SCR32 Từ chối** (lý do chính và nhận xét) → hàng chờ.
  - Duyệt: SCR-15 → **SCR32 Phê duyệt** → **MD-07 xác nhận** → hàng chờ.
- `reason_code` trong API (`02` mục 6.4) vẫn giữ là hợp của hai danh sách cũ. Danh sách hiển thị trên UI theo SCR32.
- Còn mở: **Q1** (Speaking với Examiner) và **E1** (khách xem được gì).

## G. Rà soát lần 4 (sau vòng 7)

**Kiểm tra tự động:**
- 162 frame, 1.205 liên kết, **0 liên kết hỏng**.
- Header của 49 màn người học vẫn đạt.
- Tài liệu: các chỗ còn nhắc quy tắc cũ (887px, `my-rating`, 1 thiết bị) đều nằm trong phần lịch sử và đã được gạch bỏ hoặc trỏ sang quyết định mới.

**Còn mở:**

| ID | Mức | Nội dung |
|---|---|---|
| E1 | 🟠 | Khách xem được gì (giải thích chi tiết trong trả lời cho chủ dự án ngày 28/11/2026) |
| Q1 | 🟠 | Speaking trực tiếp với Examiner |
| G9 | 🟡 | Footer SCR01 có "Về chúng tôi", "Điều khoản dịch vụ", "Hỗ trợ & liên hệ" nhưng **không có màn đích**. Đăng ký thường cần trang Điều khoản để người dùng đồng ý |
| G10 | 🟡 | SCR02 Đăng nhập và SCR03 Đăng ký **không có lối quay về SCR01** (thiếu logo bấm được hoặc nút "← Trang chủ") |

## H. Vòng 8 (28/11/2026)

| ID | Chủ dự án | Đã làm |
|---|---|---|
| E1 | **Khách không xem được gì**, theo quyết định mới | `02`: mọi API đề thi, đánh giá đề, khóa học, bài đăng, bình luận và `/search` chuyển từ `G/U` sang **`U`**. Khách chỉ gọi được API xác thực (`/auth/*`) và beacon `/analytics/events`. Frontend chặn mọi route ngoài SCR01, SCR02–SCR05, SCR07, SCR08 và chuyển về SCR01 |
| G10 | Dựng thử | Thêm link **"← Về trang chủ"** (clone kiểu chữ "← Quay lại khóa học" của SCR37), canh phải ngang logo. Logo bấm được → SCR01. Áp dụng cho 20 màn xác thực: SCR02 ×6, SCR03 ×3, SCR04 ×4, SCR05 ×2, SCR07 ×3, SCR08 ×2. **Không** áp cho SCR06 Mục tiêu học tập vì lúc đó người dùng đã đăng nhập |

Còn mở: **Q1** (Speaking với Examiner) và **G9** (các trang ở footer SCR01).

## I. Vòng 9 (28/11/2026)
- **Q1:** chủ dự án quyết **bỏ Speaking trực tiếp với Examiner**. Speaking chỉ còn một cách: câu hỏi ghi sẵn trên màn hình, thí sinh ghi âm từng câu rồi nộp, AI chấm (đúng quyết định #8).
- `02` mục 4.4: bỏ `speaking_mode` và `LIVE_EXAMINER`, bỏ ghi chú về API đặt lịch Examiner.

**⚠️ Mâu thuẫn phát sinh (X4 quay lại):** chữ trên Figma vẫn mô tả một giám khảo thật. Đề xuất sửa chữ, **giữ nguyên bố cục**:

| Node | Màn | Chữ hiện tại | Đề xuất |
|---|---|---|---|
| `232:1215`, `237:376` | SCR22 Speak – Default, Đã check | "Waiting room" | "Chuẩn bị phần thi Nói" |
| `232:1217` | SCR22 Speak – Default | "You are in the waiting room now. The examiner will enter the…" | "Kiểm tra micro và tai nghe. Câu hỏi sẽ hiện trên màn hình; bạn ghi âm câu trả lời cho từng câu." |
| `237:378` | SCR22 Speak – Đã check | "The examiner has entered the meeting. You are being connected…" | "Thiết bị đã sẵn sàng. Bấm Bắt đầu để nhận câu hỏi đầu tiên." |
| `237:517`, `237:554`, `237:633` | SCR22 Speak – Part 1/2/3 | Khung "Ảnh người phỏng vấn giả lập" | Đổi thành khung hiển thị **câu hỏi**, hoặc giữ làm hình minh họa tĩnh và ghi rõ "Câu hỏi được đọc tự động" |

Còn mở: **G9** và chờ duyệt bảng sửa chữ trên.

## J. Vòng 10 (28/11/2026): sửa chữ Speaking
Chủ dự án duyệt bảng ở mục I và chọn **đổi khung ảnh thành khung câu hỏi**. Đã sửa trên Figma, bố cục giữ nguyên:

| Node | Chữ mới |
|---|---|
| `232:1215`, `237:376` | "Chuẩn bị phần thi Nói" |
| `232:1217` | "Kiểm tra micro và tai nghe. Câu hỏi sẽ hiện trên màn hình; bạn ghi âm câu trả lời cho từng câu." |
| `237:378` | "Thiết bị đã sẵn sàng. Bấm “I’m ready, go now!” để nhận câu hỏi đầu tiên." (theo đúng nhãn nút có sẵn) |
| `237:517` Part 1 | Khung câu hỏi: "Câu 1/5 · Do you work or are you a student?" |
| `237:554` Part 2 | Khung câu hỏi: "Câu hỏi được đọc tự động. Bạn có 1 phút chuẩn bị và 2 phút để nói." (khung "Đề bài" và gợi ý bên phải giữ nguyên) |
| `237:633` Part 3 | Khung câu hỏi: "Câu 1/4 · Why do people read less nowadays?" |

Câu hỏi mẫu là dữ liệu minh họa. Khi code, nội dung lấy từ `parts[].questions` của đề. Số thứ tự "Câu x/n" lấy từ `question_count`.
Còn mở: **G9** (các trang ở footer SCR01).

## K. Rà soát lần 5 (sau vòng 10)

**Kiểm tra tự động:**
- 162 frame, 1.245 liên kết, **0 liên kết hỏng**.
- 49/49 header người học đạt.
- Không còn chữ examiner/meeting/waiting room/A-IELTS/1 thiết bị/không cần duyệt trên màn hình. "Introduction and interview" là tên chính thức của Speaking Part 1 trong IELTS, giữ nguyên.

**Đã tự sửa trong tài liệu:**
- `02`: chuyên mục `DISCUSSION` bỏ nhãn "GIẢ ĐỊNH" (đã chốt X9).
- Thống nhất mã chuyên mục `TIP`. Trước đó mục 12.4 viết nhầm thành `TIPS`.
- `06`, `07`: đánh dấu Q1, Q10/MD-03 đã xong.

**Còn lại:**

| ID | Mức | Nội dung | Đề xuất |
|---|---|---|---|
| G9 | 🟡 | Footer SCR01 có 3 trang chưa có màn | Dựng nháp, hoặc để sau |
| K1 | 🟡 | Đơn vị đánh giá chưa thống nhất: đề thi và khóa học ghi "(1,000 votes)" hoặc "(12.5k votes)" (SCR22, SCR25, SCR35), còn thẻ khóa học ở SCR44 ghi "(12.5k đánh giá)" | Dùng "đánh giá" thống nhất |
| K2 | 🟡 | Dữ liệu mẫu còn chữ "Summer" trong ô nhập SCR02/03/07 (`summer@example.com`, `Summer12345678`, tên "Summer"). Trang "Logo" và "Summer Band Button System" vẫn mang tên cũ | Đổi dữ liệu mẫu (ví dụ `minhanh@example.com`). Đổi tên 2 trang hệ thống thiết kế nếu muốn |
| K3 | ℹ️ | `02` còn **14 mục ⚠️ GIẢ ĐỊNH** chưa được xác nhận riêng (mục 12.2, đang áp dụng theo đề xuất). Ví dụ: dung lượng video 2 GB, tối đa 4 ảnh viết tay/task, xóa mềm bài thi, chỉ bạn bè mới nhắn tin được, cách tính % tiến độ, định nghĩa KPI "lượt truy cập" | Chủ dự án duyệt danh sách mục 12.2 một lần |

## L. Vòng 11 (28/11/2026)

| ID | Chủ dự án | Đã làm |
|---|---|---|
| G9 | Dựng nháp | 3 trang cho khách, dựng từ khối của SCR01: logo, chân trang, Heading1 màu cam, Heading3, Body2. Góc phải có nút Đăng kí / Đăng nhập (Button S), trên tiêu đề có link "← Về trang chủ". Chỉ hiển thị nội dung tĩnh, **không gọi API**, nên đúng quy tắc E1 (khách chỉ dùng API xác thực) |
| K1 | Sửa | Thay "votes" bằng **"đánh giá"** ở 9 chỗ (SCR22 chi tiết đề, SCR25 ×6, SCR35 ×3). Số theo kiểu Việt Nam: "(1.000 đánh giá)", "(12.5k đánh giá)" như thẻ khóa học ở SCR44 |
| K2 | Giữ nguyên dữ liệu mẫu | Không đổi |

**3 trang mới:**
- **SCR47 · Về chúng tôi** (`2056:435`): sứ mệnh, điểm khác biệt, kiểm duyệt nội dung, đội ngũ (IS207).
- **SCR48 · Điều khoản dịch vụ** (`2056:481`): tài khoản (tối đa 3 thiết bị, chống tạo nhiều tài khoản từ 1 IP), nội dung đóng góp, hành vi bị cấm, điểm AI chỉ mang tính tham khảo, dữ liệu cá nhân và quyền xóa, thay đổi điều khoản. **Văn bản nháp, cần rà soát pháp lý trước khi phát hành.**
- **SCR49 · Hỗ trợ & liên hệ** (`2056:533`): thông tin liên hệ lấy từ chân trang, và 4 câu hỏi thường gặp (quên mật khẩu, email xác thực, bị đăng xuất, đóng góp đề). Không có biểu mẫu gửi yêu cầu, vì khách không được gọi API ngoài xác thực.

**Nối luồng:**
- Link chân trang trên SCR01 và trên cả 3 trang trỏ tới nhau.
- Dòng "Tôi đồng ý với **Điều khoản dịch vụ**" ở SCR03 (3 trạng thái) → SCR48.
- Logo / "← Về trang chủ" → SCR01. Đăng nhập → SCR02, Đăng kí → SCR03.

## M. Rà soát lần 6 (sau vòng 11)

**Kiểm tra tự động:**
- 165 frame, 1.269 liên kết, **0 liên kết hỏng**.
- 49/49 header người học đạt.
- Không còn "votes", "(1,000", "examiner", "A-IELTS". "SUMMER BAND" chỉ còn ở 2 trang hệ thống thiết kế, giữ theo K2.
- **Nhóm màn của khách** (SCR01, SCR47–49, đăng nhập, đăng ký, quên mật khẩu, xác thực) **không dẫn sang màn nào cần đăng nhập**. Các liên kết còn lại chỉ là trạng thái tương tác bên trong component (ô nhập, checkbox, mascot). Các trang khách không có nút chatbot. Cả hai đều đúng E1.
- `02`: không còn API nội dung nào cho khách. Quyền `G` chỉ còn ở `/auth/*` và beacon `/analytics/events`.

**⚠️ Mâu thuẫn mới:**

| ID | Mức | Mâu thuẫn | Đề xuất |
|---|---|---|---|
| M1 | 🟠 | Hướng dẫn (Module 5) yêu cầu **báo cáo lượt truy cập**. SCR28 "Báo cáo hệ thống" (`336:2607`, `362:4604`) có các KPI: Người dùng mới · Người dùng hoạt động · Bài nộp · **Lượt thử** · Bài chấm AI. **Không có ô "Lượt truy cập"**, và "Lượt thử" chưa rõ nghĩa: lượt bắt đầu làm bài, hay trùng với "Bài nộp"? SCR46 Tổng quan (bản nháp) đã đặt ô này là "Lượt truy cập" | Đổi "Lượt thử" thành **"Lượt truy cập"** (= phiên truy cập, định nghĩa A09). Số bài đã nộp giữ ở "Bài nộp" (= lượt thi) |

## N. Vòng 12 (29/11/2026)
- **M1:** chủ dự án đồng ý. Ô "Lượt thử" trên SCR28 (`336:2742` và `362:4732`) đổi thành **"Lượt truy cập"**. Không còn chữ "Lượt thử" nào trong file.
- Bộ KPI của SCR28 và SCR46 giờ giống nhau và khớp `02` mục 8:

| Ô | Trường API | Định nghĩa |
|---|---|---|
| Người dùng mới | `new_users` | Tài khoản đã xác thực email trong kỳ |
| Người dùng hoạt động | `active_users` | Có ít nhất 1 hành động đã đăng nhập trong kỳ |
| Bài nộp (= lượt thi) | `attempts` | Số bài đã nộp trong kỳ |
| Lượt truy cập | `visits` | Số phiên truy cập, ngắt khi rảnh quá 30 phút |
| Bài chấm bởi AI | — | Số bài được chấm bằng AI |

## O. Rà soát lần 7 (sau vòng 12)

**Kiểm tra tự động:**
- 165 frame, 1.269 liên kết, **0 liên kết hỏng**.
- 49/49 header người học đạt.
- Bộ KPI của SCR28 (2 frame) và SCR46 thống nhất.
- Lần này rà thêm **header admin** (22 màn).

**Đã tự sửa:** SCR46 (bản nháp của Claude): mục "Báo cáo" trên header chưa có liên kết, do nhân bản từ SCR28 nơi mục này đang được chọn. Đã nối → SCR28.

**⚠️ Còn thiếu ở header admin (22 màn), cần chủ dự án quyết:**

| ID | Mức | Thiếu | Đề xuất |
|---|---|---|---|
| O1 | 🔴 | **Avatar "Ava" chưa có menu**, nên Admin/Moderator **không có chỗ đăng xuất**. Đây là lỗ hổng giống G1 bên người học | Dựng **DD12 · Menu tài khoản quản trị**, cùng kiểu thẻ với DD09: Hồ sơ cá nhân · Bảo mật & thiết bị · Giao diện người học · **Đăng xuất** (→ MD10) |
| O2 | 🟠 | Ô **"Tìm người dùng, nội dung..."** chưa nối tới đâu và chưa có màn kết quả | Dựng **DD13 · Tìm kiếm quản trị**, giống DD11 nhưng chia nhóm Người dùng (→ SCR13) / Nội dung (→ SCR-15 hoặc thư viện) / Báo cáo vi phạm. API: `GET /admin/search?q=` (M) |
| O3 | 🟡 | Logo "IELTS4U · QUẢN TRỊ" bấm không đi đâu | Logo → SCR46 Tổng quan |

## P. Vòng 13 (29/11/2026): dựng nháp O1–O3

| ID | Đã làm |
|---|---|
| O1 | **DD12 · Menu tài khoản quản trị** (`2060:441`). Nhân bản DD09 nên vẫn là overlay Manual, xổ dưới avatar, canh phải. Gồm 4 mục: Hồ sơ cá nhân → SCR09 · Bảo mật & thiết bị → SCR11 · **Giao diện người học** → SCR44 · **Đăng xuất** → MD10 → SCR01 |
| O2 | **DD13 · Tìm kiếm quản trị** (`2060:450`). Cùng kiểu thẻ với DD11, xổ dưới ô tìm kiếm. Kết quả chia 3 nhóm: **Người dùng** (→ SCR13, "Xem tất cả" → SCR12), **Nội dung** (→ SCR-15 nếu đang chờ duyệt, → Thư viện nếu đã duyệt), **Báo cáo vi phạm** (→ màn Báo cáo vi phạm). API mới: `GET /admin/search` (`02` mục 8) |
| O3 | Logo "IELTS4U · QUẢN TRỊ" → SCR46 Tổng quan |

- Đã nối trên **22 màn quản trị**, tổng 65 liên kết.
- Ghi chú: Admin/Mod mở Hồ sơ và Bảo mật thì dùng chung màn SCR09/SCR11 (header người học), vì Figma chưa có màn hồ sơ riêng cho quản trị.

## Q. Rà soát lần 8 (sau vòng 13)

**Kiểm tra tự động:**
- 1.347 liên kết, **0 liên kết hỏng**.
- 22/22 header quản trị: mọi mục đã nối (trừ mục đang chọn trên chính màn đó).
- Lần đầu quét **mọi nút (Button) chưa nối** trên toàn file.

**Đã tự sửa:**
- SCR21 Danh sách bài thi (Default và Tìm thấy): 4 nút **"Xem chi tiết"** trên thẻ đề chưa nối → SCR22 chi tiết đề.
- Bản nháp SCR40 / 40a–c: "Xuất bản" → SCR45; "Xem trước" → SCR36 (góc nhìn người học).
- SCR40 Contributor: "Gửi duyệt" → Đóng góp của tôi.

**Nút chưa nối nhưng hợp lệ (không cần màn đích):**
- Bộ lọc trong trang: Tất cả / Listening / … ở SCR33, SCR35; chuyên mục ở SCR41.
- Nút ở trạng thái đang chạy: "Đang đăng nhập…", "Gửi lại sau 00:45", "Đang đăng xuất…".
- "Lưu nháp", "Phân giải bằng AI", "Lưu cấu hình", "Gửi" bình luận: thao tác tại chỗ, kết quả hiện ngay trên cùng màn.

**Còn hỏi:**

| ID | Mức | Nội dung | Đề xuất |
|---|---|---|---|
| Q12 | 🟡 | SCR10 Mục tiêu học tập: nút "Lưu thay đổi" **không có trạng thái "Lưu thành công"** (SCR09 Hồ sơ có) | Dùng toast giống "Toast · Đã xóa bài làm" với chữ "Đã lưu mục tiêu", hoặc thêm frame SCR10 – Lưu thành công nhân bản từ SCR09 |
| Q13 | 🟡 | Admin/Mod dùng chung màn Hồ sơ và Bảo mật (header người học) | Giữ, hoặc dựng bản có header quản trị |

## R. Vòng 14 (29/11/2026)
- **Q12 → (a):** dựng **Toast · Đã lưu mục tiêu** (`2062:441`), nhân bản "Toast · Đã xóa bài làm". Đây là overlay Manual, hiện ngay dưới nút "Lưu thay đổi" của SCR10 và tự đóng sau 2 giây (`AFTER_TIMEOUT` → đóng). API: `PUT /me/goals` trả 200 thì hiện toast, lỗi thì hiện lỗi tại form.
- **Q13 → giữ nguyên:** Admin/Mod dùng chung SCR09 Hồ sơ và SCR11 Bảo mật với người học.
- **⚠️ Q14 (mới, cần chủ dự án quyết):** khi Admin/Mod đang ở các màn có header người học (Hồ sơ, Bảo mật, hoặc sau khi bấm "Giao diện người học"), **không có lối quay lại khu quản trị**. Đề xuất: menu avatar DD09 hiện thêm mục **"Khu quản trị" → SCR46**, chỉ với role ≥ MODERATOR.
- **Q14 → đồng ý (29/11/2026):** menu avatar người học DD09 (`2038:610`) có thêm mục **"Khu quản trị"** → SCR46 Tổng quan, nằm ngay trên "Đăng xuất". Quy tắc hiển thị khi code:

| Mục | Hiện với |
|---|---|
| Hồ sơ cá nhân, Mục tiêu học tập, Bảo mật & thiết bị, Dashboard tiến độ, Đăng xuất | Mọi người dùng |
| Đóng góp của tôi | role ≥ CONTRIBUTOR |
| Khu quản trị | role ≥ MODERATOR |

  Frame trên Figma hiện **đủ 7 mục** để duyệt giao diện. Server vẫn kiểm tra quyền ở mọi API `/mod/*` và `/admin/*`; việc ẩn mục trên menu không thay cho kiểm tra quyền.

## S. Rà soát lần 9 (sau vòng 14)

**Kiểm tra tự động:**
- 168 frame, 1.363 liên kết, **0 liên kết hỏng**.
- 49/49 header người học và 22/22 header quản trị đã nối đủ, trừ mục đang chọn trên chính màn đó.
- Mọi bản nháp đều có lối vào, trừ 2 khung hợp lệ: MD06b (rẽ nhánh khi code, Q5) và M02 (bản dùng thật là M02b).

**Không còn mâu thuẫn mới** giữa hướng dẫn, Figma và tài liệu.

**Việc còn treo (không phải mâu thuẫn):**

| ID | Nội dung |
|---|---|
| K3 | 14 mục ⚠️ GIẢ ĐỊNH ở `02` mục 12.2 chưa được xác nhận riêng |
| T1 | Các màn **"BẢN NHÁP"** (SCR38–49, DD08–DD13, MD06b, MD10–MD14, M01–M05, toast…) theo `03` là "chưa phải thiết kế chuẩn cho tới khi được duyệt". Cần chủ dự án **duyệt chung một lần**, ví dụ bằng cách bỏ chữ "BẢN NHÁP" khỏi tên frame, trước khi bắt đầu code |

## T. Vòng 15 (29/11/2026): duyệt toàn bộ bản nháp
- Chủ dự án **duyệt tất cả**. Đã đổi tên **41 frame/section** trên Figma:
  - Bỏ "· BẢN NHÁP" khỏi tên frame.
  - Ba section đổi thành "[Đã duyệt 29/11/2026] Màn bổ sung", "… Khóa học · Diễn đàn · Flashcard", "… Đợt 3 · Màn thiếu G1–G8, X6, X7".
- Node ID không đổi, nên mọi tham chiếu trong `03`–`07` vẫn đúng. Các tên frame cũ trong tài liệu được hiểu là tên trước khi bỏ hậu tố.
- Chữ "Bản nháp" còn lại trong màn hình là **nhãn trạng thái nội dung** (`DRAFT`), không phải dấu bản nháp thiết kế.

**Rà soát sau khi duyệt:** 1.363 liên kết, 0 liên kết hỏng. Không có mâu thuẫn mới.

**Còn treo:**
- **K3:** 14 giả định ở `02` mục 12.2.
- **T2:** SCR48 vẫn ghi "Bản nháp – cần rà soát pháp lý trước khi phát hành". Thiết kế đã duyệt, nhưng **nội dung điều khoản** cần người có chuyên môn pháp lý xem trước khi phát hành thật.
