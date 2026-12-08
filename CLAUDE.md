# IELTS4U — HƯỚNG DẪN CHUNG (BẮT BUỘC)

> Nguồn: `IS207_instruction.txt` do chủ dự án cung cấp. Mọi công việc trong repo này BẮT BUỘC tuân theo tài liệu này, không được bỏ qua dưới bất kỳ hình thức nào.

## Phạm vi chức năng

### Module 1 — Quản lý thi thử (Exam Management)
- Nộp bài thi Nghe, Nói, Đọc, Viết.
- Quản lý bài thi đã nộp và dữ liệu bài làm.
- Hỗ trợ bản viết tay qua OCR và bản ghi âm phần Nói.

### Module 2 — Quản lý ngân hàng đề và nội dung đóng góp (Content Management)
- Thêm đề thi, câu hỏi, bài làm mẫu và bài viết/post/forum.
- Chỉnh sửa đề thi, câu hỏi và nội dung đóng góp.
- Trạng thái nội dung: bản nháp, chờ duyệt, đã duyệt, bị từ chối, đã gỡ.
- Xóa hoặc rút nội dung đã đóng góp.
- Tạo, chỉnh sửa và xóa khóa học, bài giảng, video, bộ flashcard.

### Module 5 — Thống kê và báo cáo (Analytics & Reporting)
- Xem kết quả bài làm và báo cáo chấm AI.
- Dashboard tiến độ học tập và phân tích năng lực.
- Báo cáo lượt thi, lượt truy cập, người dùng hoạt động.
- Thống kê nội dung đóng góp, duyệt và từ chối theo tuần/tháng, danh mục và người đóng góp.

### Module 6 — Mạng xã hội học tập (Social Learning)
- Thêm bạn bè, gửi và nhận lời mời kết bạn. Xóa bạn bè.
- Nhắn tin và trao đổi với người học khác.

### Module 7 — Quản lý tài khoản và phân quyền (Identity & Access Management)
- Đăng ký, đăng nhập, quên mật khẩu.
- Cập nhật hồ sơ và mục tiêu học tập.
- Vai trò User, Contributor, Moderator, Admin.
- Quản lý phiên đăng nhập, thiết bị và thu hồi phiên.
- Phê duyệt hoặc từ chối đề thi, câu hỏi, bài mẫu và bài đăng.

## Tác nhân
- **Learner**.
- **Contributor**: quyền của Learner + đăng nội dung.
- **Admin/Moderator**: phân quyền, bảo mật, kiểm duyệt.
- **AI Service**: OCR, chấm điểm, speech-to-text, chatbot.

## Tóm tắt CRUD & báo cáo
- Thêm: nộp bài thi; thêm đề thi, câu hỏi, bài làm, post/forum; tạo khóa học, bài giảng, flashcards; thêm bạn bè.
- Xóa: bài thi & dữ liệu học; nội dung đóng góp; khóa học, câu hỏi, flashcards; bạn bè.
- Sửa: hồ sơ & mục tiêu học tập; đề thi, câu hỏi, nội dung học tập.
- Báo cáo: kết quả & chấm AI; dashboard tiến độ & năng lực; báo cáo quản trị (lượt thi, lượt truy cập, thống kê nội dung theo tuần/tháng, theo mục/nội dung đóng góp).

## Bảo mật & phân quyền
- Đăng nhập, đăng ký, quên mật khẩu.
- Mặc định là User; Admin/Mod phê duyệt role Contributor.
- Phê duyệt role, nội dung, kiểm duyệt.
- Quản lý phiên (chống bot/DDoS): thu hồi phiên liên tục, giới hạn số thiết bị đồng thời/tài khoản, phát hiện nhiều tài khoản bất thường từ 1 địa chỉ IP.

## Tham khảo
British Council IELTSFlex, Prep, DOL, giao diện thi IELTS thật của Inspera.
Figma: https://www.figma.com/design/07CDt4E9v9Rog9ki0p1mU6/web--Copy-?node-id=0-1

## Yêu cầu bắt buộc
1. Giao diện phải **GIỐNG HỆT** Figma.
2. Đảm bảo đủ bảo mật và các yêu cầu trên.
3. Khi có **mơ hồ, xung đột, mâu thuẫn**: DỪNG NGAY, báo cáo và thảo luận với chủ dự án cho đến khi không còn sơ hở.
4. Viết docs giải thích chuyên sâu mọi việc đã làm, lưu trên GitHub ở **nhánh riêng tên `docs`**.
5. Giới hạn context ~500k token, sau đó compact.
