# Báo cáo đối chiếu Figma ↔ Hướng dẫn chung (IS207)

- Ngày rà soát: 28/11/2026
- File Figma: `07CDt4E9v9Rog9ki0p1mU6` — 1 page, 144 frame cấp cao nhất (≈110 màn hình/modal/dropdown).
- Phương pháp: trích xuất toàn bộ cây node (metadata) + text của từng frame, đối chiếu với từng dòng của `CLAUDE.md`.
- Mức độ: **🔴 Chặn** (không thể viết API/triển khai đúng nếu chưa quyết) · **🟠 Quan trọng** · **🟡 Nhỏ**.

> Theo Yêu cầu #3, công việc **dừng lại** ở đây cho tới khi các mục 🔴 được chủ dự án quyết định.

---

## A. Mâu thuẫn giữa Figma và Hướng dẫn (thiếu/khác chức năng)

| ID | Mức | Hướng dẫn yêu cầu | Figma thể hiện | Câu hỏi cần quyết |
|---|---|---|---|---|
| A01 | 🔴 | M2: Tạo/sửa/xóa **khóa học, bài giảng, video, bộ flashcard** | Chỉ có màn **xem** khóa học (SCR35–37). **Không có** màn tạo/sửa khóa học, bài giảng, video; **không có bất kỳ màn flashcard nào** | Ai được tạo khóa học (Admin? Contributor?) Có cần qua duyệt không? Flashcard có làm không, nếu có thì thiết kế ở đâu? |
| A02 | 🔴 | M2: "bài viết/post/**forum**" do người dùng đóng góp | "Bài đăng" (node `364:6249`) là màn **Admin** soạn Thông báo / Mẹo học / Tin tức, có lên lịch & ghim. **Không có forum** cho người học (không có danh sách thread, bình luận, trả lời) | Forum có thuộc phạm vi không? "Bài đăng" của Contributor (loại tài liệu trong SCR29) khác gì "Bài đăng" Admin? |
| A03 | 🔴 | M2: Thêm **đề thi, câu hỏi** (ngân hàng đề) | SCR29 "Thêm tài liệu" chỉ cho **upload tệp** (PDF/DOCX/MP3/PNG ≤20MB) + ô text "Đáp án và ghi chú". Nhưng giao diện làm bài (SCR22) cần đề **có cấu trúc** (part, câu, loại câu hỏi, đáp án) để chấm tự động L/R | Đề thi upload dạng tệp được chuyển thành đề có cấu trúc bằng cách nào? (a) Moderator nhập tay bằng một trình soạn đề (chưa có trong Figma), (b) AI parse tệp, (c) Contributor nhập form có cấu trúc (chưa có trong Figma)? |
| A04 | 🔴 | Mặc định User; **Admin/Mod phê duyệt role Contributor** (ngụ ý có yêu cầu từ người dùng) | Không có màn người dùng **xin** làm Contributor. Chỉ có Admin chủ động đổi vai trò (SCR13, MD2) | Có luồng "Đăng ký làm Contributor" không? Nếu không, việc "phê duyệt" = Admin tự đổi role? |
| A05 | 🔴 | Quản lý phiên: giới hạn **số thiết bị đồng thời**, phát hiện **nhiều tài khoản bất thường từ 1 IP**, chống bot/DDoS | Chỉ có SCR11 (người dùng xem & đăng xuất thiết bị). Không có màn Admin cấu hình giới hạn, xem IP đáng ngờ, thu hồi phiên người khác; mục "Cài đặt" admin không có màn | Giới hạn bao nhiêu thiết bị? Khi vượt: chặn đăng nhập mới hay đá phiên cũ nhất? Ngưỡng "bất thường" (vd. >N tài khoản/IP/24h)? Admin có cần UI cho phần này không (Figma không có)? |
| A06 | 🟠 | M1/Xóa: "**Xóa bài thi & dữ liệu học**" | SCR33 Lịch sử chỉ có "Xem kết quả", "Làm lại"; SCR27 Admin chỉ có "Xem". **Không có nút xóa** ở đâu | Ai được xóa bài làm (chính người học / Admin)? Xóa cứng hay xóa mềm? Nút đặt ở đâu? |
| A07 | 🟠 | M2: Trạng thái **nháp / chờ duyệt / đã duyệt / bị từ chối / đã gỡ**; "**rút** nội dung" | Figma có thêm: "Đang hiển thị", "**Đã ẩn**" (Thư viện), "**Đã lên lịch**" (Bài đăng, và tùy chọn "Lên lịch hiển thị" khi duyệt). Không có nút **Rút** (withdraw) cho nội dung đang chờ duyệt | "Đã ẩn" = "Đã gỡ"? Thêm trạng thái "Đã lên lịch"? "Rút" khác "Xóa" thế nào (rút về nháp?) |
| A08 | 🟠 | M6: Nhắn tin với **người học khác** | Chỉ nhắn với **bạn bè**; hủy kết bạn → khung chat **chỉ đọc** (SCR-20 `140:671`) | Có cho nhắn tin với người chưa là bạn không? |
| A09 | 🟠 | M5: Báo cáo **lượt truy cập, người dùng hoạt động** | SCR28 chỉ là khung placeholder ("Tên chỉ số", "Tên chuỗi", "Mốc giá trị") | Danh sách chỉ số chính xác? Định nghĩa "người dùng hoạt động" (DAU/MAU, đăng nhập hay có làm bài)? "Lượt truy cập" = page view hay session? |
| A10 | 🟡 | (Không có trong hướng dẫn) | Figma có thêm: Thông báo NT-01..06, Nhắc ôn tập theo giờ, AI Assistant chatbot, đánh giá khóa học & đề thi (sao), Báo cáo vi phạm (người/nội dung/tin nhắn), Streak, quản lý **Nhãn**, Xuất Excel/PDF, "Cảnh báo người đăng" | Xác nhận các chức năng này **có** trong phạm vi (tôi đề xuất: có, vì Figma là chuẩn giao diện) |

## B. Mâu thuẫn nội bộ trong Figma

| ID | Mức | Mô tả | Câu hỏi |
|---|---|---|---|
| B01 | 🔴 | **Tên thương hiệu không thống nhất**: "IELTS4U" (SCR01–08, email, AI Assistant) · "SUMMER BAND" (logo, header người học, trang chủ) · placeholder "Tên thương hiệu" (toàn bộ màn admin, bạn bè, hộp thư, thông báo) | Dùng tên nào? Logo nào? |
| B02 | 🔴 | *(Đính chính 28/11: cả hai đều là header ngang, chỉ khác kiểu header. Xem `02` mục 12.1 R6.)* **Hai bộ khung (layout) khác nhau cho người học**: màn Hồ sơ/Thi thử/Khóa học dùng header "Trang chủ · Khóa học · Thi thử · Lịch sử · Bạn bè · Tài khoản"; màn Bạn bè/Hộp thư/Thông báo/Đóng góp của tôi lại dùng sidebar kiểu admin "Tổng quan · Khóa học · Người dùng · Nhãn · Lịch sử · Số lượng". Trang chủ khách: "Tổng quan · Khóa học · Người dùng". Sketch trang chủ: "Luyện thi · Ôn tập". SCR25 có thêm mục "A-IELTS" | "Giống hệt" thì phải giữ 2 layout khác nhau? Hay chuẩn hóa về 1 layout (layout nào)? Learner có thấy mục "Người dùng" không? "A-IELTS" là gì? |
| B03 | 🔴 | **Placeholder chưa thay**: "Tên chỉ số", "Tên chuỗi", "Mốc giá trị", "Đường dẫn / Tiêu đề / Mô tả", "Nhãn bộ lọc / Giá trị", "Text", "Dữ liệu mẫu", "Số lượng", "Chữ đại diện", "Label", "IMAGE", ghi chú viết hoa ("GHI NHẬN XÉT CỦA AI Ở ĐÂY…", "TƯƠNG TỰ NẾU CÓ MẤY PART…") | Khi code "giống hệt", tôi thay placeholder bằng dữ liệu thật theo ngữ cảnh — đúng ý bạn chứ? |
| B04 | 🟠 | **Tiêu đề cột bị copy sai**: SCR27 (Bài thi đã nộp) và "Đóng góp của tôi" dùng cột "Thứ hạng / Người đóng góp / Đã gửi / Tỷ lệ được duyệt" — không khớp dữ liệu hiển thị | Cung cấp tên cột đúng, hoặc cho phép tôi đặt theo dữ liệu? |
| B05 | 🟠 | **Hai modal Từ chối khác nhau**: MD-03 (`145:604`: Sai nội dung/Trùng lặp/Vi phạm bản quyền/Chất lượng thấp/Khác; ≥10 ký tự) vs SCR32 (`397:1202`: Sai đáp án/Vi phạm bản quyền/Nội dung không phù hợp/Chất lượng chưa đạt/Lý do khác; ≤500 ký tự). **Hai modal Duyệt**: MD-07 (đơn giản) vs SCR32 (có "Lên lịch hiển thị" + ghi chú) | Dùng bộ nào? (đề xuất: SCR32 vì mới hơn, gộp rule ≥10 & ≤500) |
| B06 | 🟠 | **Đánh số SCR lệch**: bảng "Danh mục nút" ghi SCR21–24 = Làm bài & nộp, SCR25–28 = Dashboard & báo cáo; thực tế SCR24 = Dashboard, SCR25 = Kết quả, SCR26–28 = báo cáo admin, SCR33–37 = Lịch sử/Khóa học. Trùng tên frame: SCR04 ×2 (một bản có "Đổi email"), SCR-18 ×2, "SCR: Thư viện nội dung" dùng cho màn Bài đăng | Bản nào là chính thức? SCR04 có nút "Đổi email" hay không? |
| B07 | 🟠 | Band mục tiêu chỉ có 5.0 → **8.0+** (SCR06/SCR10) nhưng Tìm bạn hiển thị "Band mục tiêu **8.5**" | Thang band mục tiêu chính xác? |
| B08 | 🟠 | Màn **Quên mật khẩu – Lỗi** hiển thị "Bạn đã nhập **sai** quá 5 lần" — quên mật khẩu không có gì để nhập sai; đây phải là rate-limit gửi email | Đổi thành "Bạn đã yêu cầu quá nhiều lần…"? Ngưỡng bao nhiêu lần/khoảng thời gian? |
| B09 | 🟡 | Tab "Báo cáo vi phạm" có bộ đếm "Chưa xử lý / **Nháp** / Đã bỏ qua" — "Nháp" vô nghĩa với báo cáo | Đổi thành "Đã xử lý"? |
| B10 | 🟡 | Lỗi chính tả: "Stimulation test mode" (→ Simulation), "LUYỆN ĐỀ IETLS", "Danh sách bải thi", "read out lound", "paraphase", "Từ vừng". Tiêu chí Writing ghi "Grammar" (chuẩn IELTS: Grammatical Range & Accuracy) | "Giống hệt" có bao gồm giữ nguyên lỗi chính tả? (đề xuất: sửa) |
| B11 | 🟡 | Chọn chế độ Speaking ghi "Part 1 (**13** questions)" — trùng số với Reading Part 1, nghi copy | Xác nhận số câu Speaking Part 1 |

## C. Điểm mơ hồ nghiệp vụ ảnh hưởng trực tiếp tới API

| ID | Mức | Mô tả |
|---|---|---|
| C01 | 🔴 | **Speaking**: "Ảnh người phỏng vấn giả lập", "Waiting room / examiner entered" → AI examiner hội thoại **thời gian thực** (streaming) hay câu hỏi **ghi sẵn** + thí sinh ghi âm từng câu rồi nộp? (khác hẳn kiến trúc API: WebSocket/WebRTC vs upload file) |
| C02 | 🟠 | Trạng thái đề "**Đang làm**" + Full test ~3 giờ → cần **lưu nháp/autosave** & tiếp tục bài làm. Có cho tiếp tục trên thiết bị khác không? Hết giờ thì tự nộp? |
| C03 | 🟠 | Bài thi có trạng thái "**Lỗi chấm AI**" (SCR27): xử lý thế nào — tự chấm lại, Admin bấm chấm lại, hay Moderator chấm tay? Điểm AI có được người chấm sửa không? |
| C04 | 🟠 | **OCR viết tay**: sau khi OCR, người học có được xem/sửa văn bản trước khi nộp không? (Figma chỉ có upload ảnh) Một task được bao nhiêu ảnh? |
| C05 | 🟠 | **Khóa tài khoản khi sai mật khẩu 5 lần / 15 phút**: khóa theo tài khoản (dễ bị kẻ xấu khóa tài khoản nạn nhân) hay theo tài khoản + IP? Đề xuất: theo cặp (tài khoản, IP) + CAPTCHA theo IP. |
| C06 | 🟡 | Màn đăng nhập "Email chưa được xác thực" tiết lộ email tồn tại, trong khi Quên mật khẩu lại chống dò email ("Nếu email tồn tại…"). Chấp nhận đánh đổi này? (đề xuất: chỉ hiển thị khi mật khẩu đúng) |
| C07 | 🟡 | Khách chưa đăng nhập được xem gì? Trang chủ ghi "Cần đăng nhập" ở thẻ đề thi — danh sách đề/khóa học có public không? |
| C08 | 🟡 | Phân quyền chi tiết Moderator vs Admin: Moderator có đổi role, xem nhật ký, xem báo cáo hệ thống, quản lý phiên người khác không? (MD2 chỉ nói Moderator được thêm "Duyệt/từ chối nội dung") |

## D. Xung đột về quy trình làm việc

| ID | Mức | Mô tả |
|---|---|---|
| D01 | 🔴 | Hướng dẫn yêu cầu đẩy docs lên nhánh **`docs`**, nhưng phiên làm việc này chỉ được phép push lên nhánh `claude/admiring-darwin-15i8qm`. Cần bạn xác nhận cho phép tạo & push nhánh `docs`. |
| D02 | 🟡 | "Giới hạn context 500k token rồi tự compact": việc compact do hệ thống tự quyết, tôi không cấu hình được ngưỡng; tôi sẽ chủ động ghi tiến độ vào docs để không mất ngữ cảnh. |
| D03 | 🟡 | Hướng dẫn đánh số Module 1, 2, **5, 6, 7** — thiếu Module 3, 4. Có module nào bị thiếu (vd. Khóa học/Flashcard, AI)? |

---

## E. Quyết định của chủ dự án (28/11/2026)

| # | Mục | Quyết định |
|---|---|---|
| 1 | A01 | Flashcard tích hợp vào học liệu (một loại bài học trong khóa học). *Còn mở: ai tạo khóa học → R1 trong `02-api-specification.md`* |
| 2 | A02 | "Bài đăng" chính là Forum |
| 3 | A03 | Dùng cả 3 cách: Moderator nhập tay, AI đọc tệp rồi phân giải, hoặc form có cấu trúc ngay từ đầu |
| 4 | A04 | Contributor giống hệt Learner, chỉ thêm quyền đăng bài. Không có luồng xin làm Contributor |
| 5 | A05 | ~~Tối đa 1 thiết bị/tài khoản~~ → **vòng 3 (X1): tối đa 3 thiết bị**. "Nhiều tài khoản bất thường" = 1 IP tạo nhiều tài khoản trong thời gian ngắn. *Còn mở: đá phiên cũ hay chặn phiên mới → R4* |
| 6 | B01 | Tên thương hiệu: **IELTS4U**. *Còn mở: layout (B02) → R6* |
| 7 | B03 | Được thay placeholder bằng dữ liệu thật |
| 8 | C01 | Speaking: câu hỏi ghi sẵn trên màn hình, thí sinh ghi âm rồi nộp, AI chấm theo câu trả lời |
| 9 | D01 | Đồng ý tạo và push nhánh `docs` |

### Vòng 2 (28/11/2026)
| # | Mục | Quyết định |
|---|---|---|
| 1 | R1 | ~~Mod/Admin tạo khóa học không cần duyệt~~ → **vòng 3 (X3): Mod tạo cần Admin duyệt, Admin tạo hiệu lực ngay**. Contributor tạo được nhưng cần Mod/Admin duyệt |
| 2 | R2 | Forum có bình luận/trả lời |
| 3 | R4 | Đăng nhập máy mới đá phiên cũ, không gửi email |
| 4 | R3, R5 | Tạo bản nháp màn hình trên Figma để chủ dự án xem |
| 5 | R6 | Chọn layout theo đa số Figma. Web điện thoại mặc định sidebar thu gọn |
| 6 | R7 | Ghi rõ từng mục đang áp dụng theo đề xuất → `02-api-specification.md` mục 12.2 |
