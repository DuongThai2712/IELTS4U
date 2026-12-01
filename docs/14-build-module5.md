# 14 · Giai đoạn 4 — Module 5: Thống kê và báo cáo

Nhánh code: `feature/system-build`, PR [DuongThai2712/IELTS4U#1](https://github.com/DuongThai2712/IELTS4U/pull/1). Tài liệu này tiếp nối [`13-build-module2.md`](13-build-module2.md).

| Commit | Nội dung |
|---|---|
| `45f053a` | Backend: dashboard tiến độ, bài thi đã nộp (chấm lại, sửa điểm, xóa), báo cáo hệ thống và đóng góp, tổng quan, nhật ký, tìm kiếm quản trị, lượt truy cập, xuất Excel |
| `21267af` | Web: SCR24, SCR27, SCR28, SCR26, Nhật ký hoạt động, SCR46, DD13, beacon lượt truy cập |

SCR33 (Lịch sử bài thi) và SCR34/SCR25 (Kết quả) đã làm ở giai đoạn 2 nên không làm lại.

## 1. Quyết định của chủ dự án (vòng 24, đồng ý cả 14 đề xuất)

| # | Vấn đề | Cách làm |
|---|---|---|
| 1 | SCR24 có hai bộ chọn thời gian | Ô "Thời gian" áp cho 3 thẻ số liệu, kết quả theo kỹ năng và phân tích. Nút 7/30/90 ngày chỉ áp cho biểu đồ. "So với tháng trước" đổi thành **"so với kỳ trước"** (kỳ liền trước, cùng độ dài). |
| 2 | Trục ngang biểu đồ SCR24 | 7 ngày: mỗi điểm một ngày, nhãn T2…CN. 30 ngày: mỗi điểm một ngày, nhãn dd/mm. 90 ngày: mỗi điểm một tuần. Giá trị là band trung bình. Ngày không có bài thì bỏ qua và đường nối liền. |
| 3 | "Lọc theo" kỹ năng | Chỉ lọc 3 thẻ số liệu và biểu đồ. "Kết quả theo kỹ năng" luôn đủ 4 kỹ năng. |
| 4 | "Phân tích kỹ năng" | Điểm mạnh là kỹ năng có band ≥ Overall. Với kỹ năng cần cải thiện: Viết/Nói lấy tối đa 3 gợi ý của lần chấm AI gần nhất; Nghe/Đọc gợi ý "Luyện dạng …" theo dạng câu có tỷ lệ sai cao nhất. |
| 5 | % mục tiêu | (band TB 30 ngày − band bài đầu tiên) / (band mục tiêu − band bài đầu tiên), giới hạn 0–100. |
| 6 | "Gợi ý luyện tập" | 1 đề chưa làm của kỹ năng yếu nhất. Nếu kỹ năng đó không còn đề, xét lần lượt các kỹ năng ưu tiên trong mục tiêu rồi các kỹ năng còn lại. |
| 7 | Mã bài "B-10482" | Thêm cột `attempts.seq` tăng dần từ 10001. Cột "Hình thức" là Làm trên web / Ảnh bài viết tay (OCR) / Ghi âm. |
| 8 | Menu "•••" (C03) | Gồm Xem kết quả, Chấm lại AI, Sửa điểm thủ công (Mod/Admin; chỉ Viết/Nói; bắt buộc lý do), Xóa (chỉ Admin). |
| 9 | "Xuất báo cáo" | Excel đúng dữ liệu đang lọc. Chỉ Admin thấy nút. Mỗi lần xuất ghi nhật ký `EXPORT`. |
| 10 | Cột biểu đồ "theo tuần" | SCR28/SCR26: 7 ngày theo ngày, 30 ngày thành 5 tuần, 90 ngày thành 13 tuần, "Tùy chọn" theo ngày nếu ≤ 31 ngày, dài hơn thì theo tuần. SCR46 luôn hiện 8 tuần. |
| 11 | "Top 5 người có thành tích tốt" | Xếp theo band trung bình trong kỳ, chỉ tính người có ≥ 3 bài. "Tỷ lệ hoàn thành" = bài đã nộp / bài đã bắt đầu. "Xem thêm" mở rộng tại chỗ tới 10 đề. |
| 12 | Chữ sai do sao chép | Mô tả SCR28 đổi thành "Người dùng, bài nộp, hoạt động chung của hệ thống." Bỏ câu "Dữ liệu mẫu" ở SCR26/27/28. |
| 13 | SCR46 "Yêu cầu lên Contributor" mâu thuẫn A04 | Đổi thành **"Bài chấm AI lỗi"**, dẫn tới SCR27 lọc sẵn trạng thái lỗi. Bản nháp Figma đã sửa (nút `2029:3598`). |
| 14 | Nút "Chi tiết" của Nhật ký | Hộp thoại theo khung MD2: thời gian, người thực hiện và vai trò, hành động, đối tượng, kết quả, IP đã che, trình duyệt, giá trị trước/sau. Tab Nhật ký chỉ Admin thấy. |

## 2. Dữ liệu (migration `2026_12_02_000001_module5_analytics`)

| Thay đổi | Mục đích |
|---|---|
| `attempts.seq` (AUTO_INCREMENT UNIQUE, bắt đầu 10001) | Mã bài hiển thị `B-{seq}`. Bài cũ được đánh số theo thời điểm bắt đầu. |
| `audit_logs.actor_role`, `result`, `user_agent` + chỉ mục | Cột "Vai trò", "Kết quả" và trình duyệt trong chi tiết. |
| `user_activity_days (user_id, day)` | "Người dùng hoạt động": có ít nhất một yêu cầu đã đăng nhập trong ngày (giờ VN). Ghi tối đa một lần mỗi người mỗi ngày, từ `SessionCacheService::touch`. |
| `visits` | "Lượt truy cập" là một phiên của trình duyệt, ngắt khi rảnh quá 30 phút. |

### 2.1 Định nghĩa chỉ số (vòng 12)

| Chỉ số | Cách đếm trong kỳ |
|---|---|
| Người dùng mới | Tài khoản có `email_verified_at` trong kỳ |
| Người dùng hoạt động | Số người khác nhau có ít nhất 1 ngày trong `user_activity_days` |
| Bài nộp | Bài đã nộp (`submitted_at`), kể cả bài người học đã xóa sau đó, để giữ thống kê ẩn danh |
| Lượt truy cập | Số dòng `visits` có `started_at` trong kỳ |
| Bài chấm bởi AI | Bài nộp có phần Viết hoặc Nói (Full test hoặc kỹ năng Viết/Nói) |

Mọi kỳ tính theo giờ Việt Nam: lớp `App\Services\Analytics\Period`, khoảng [from, to). Phần trăm "so với kỳ trước" = (kỳ này − kỳ trước) / kỳ trước. Kỳ trước bằng 0 thì không hiện nhãn.

### 2.2 Beacon lượt truy cập

`POST /api/v1/analytics/events` với thân `{client_id, events: [{type: "PAGE_VIEW", path}]}`:
- Không cần đăng nhập. Tối đa 20 sự kiện mỗi lần, 120 lần/phút cho mỗi dải IP.
- `client_id` là 32 ký tự hex ngẫu nhiên lưu trong `localStorage`, không chứa thông tin cá nhân. Không lưu IP hay đường dẫn.
- Web gom sự kiện 2 giây một lần và gửi nốt khi trang bị ẩn (`sendBeacon`). Khu quản trị không tính lượt truy cập.

## 3. API

### 3.1 Người học
`GET /me/dashboard?skill=ALL|LISTENING|…&range=7d|30d|90d&chart_range=7d|30d|90d` trả về:

```json
{ "has_data": true, "period": {"range":"30d","from":"…","to":"…"}, "skill": "ALL",
  "summary": {"total_attempts":4,"total_delta":4,"avg_band":3.8,"avg_delta":null,"best_band":6.5,"best_delta":null},
  "progress": {"range":"7d","points":[{"label":"T2","from":"…","to":"…","band":6.5}]},
  "by_skill": {"LISTENING":2.5,"READING":0,"WRITING":6.5,"SPEAKING":6,"OVERALL":3.8},
  "analysis": {"overall":3.8,"strengths":["WRITING","SPEAKING"],"improvements":[{"skill":"LISTENING","tips":["Luyện dạng Form Completion"]}]},
  "goal": {"target_band":"7.0","progress_percent":70},
  "recommendation": {"exam_id":"…","skill":"READING","title":"Luyện tập Reading - Passage 1","topic":"…","cover_url":"…"} }
```

`has_data = false` (chưa từng nộp bài) thì web hiện trạng thái trống 271:850.

### 3.2 Quản trị (Moderator trở lên; các mục ghi "A" chỉ Admin)

| Method | Path | Mô tả |
|---|---|---|
| GET | `/admin/attempts?q&skill&form&range&status&page&page_size` | SCR27. `q` tìm theo mã bài (`B-10482` hoặc `10482`), tên hoặc email người dùng, tên đề. `meta.counts` dùng cho 4 ô trạng thái. |
| GET | `/admin/attempts/export?…` (A) | Excel theo bộ lọc |
| GET | `/admin/attempts/{id}` | Kết quả, người làm, nhật ký job AI |
| POST | `/admin/attempts/{id}/regrade` | Chấm lại AI |
| PATCH | `/admin/attempts/{id}/scores` | Sửa điểm `{skill, band, criteria?, comment?, reason}` |
| DELETE | `/admin/attempts/{id}` (A) | Xóa mềm, giống người học xóa |
| GET | `/admin/overview` | SCR46 |
| GET | `/admin/reports/system?range=7d\|30d\|90d\|custom&from&to` | SCR28 |
| GET | `/admin/reports/contributions?…&type&contributor_id` | SCR26 |
| GET | `/admin/reports/{overview\|system\|contributions\|audit-logs}/export` (A) | Excel |
| GET | `/admin/audit-logs?q&range&actor_id&action&result&page` (A) | Nhật ký |
| GET | `/admin/audit-logs/{id}` (A) | Chi tiết, có trước/sau |
| GET | `/admin/search?q=` | DD13. `q` ≥ 2 ký tự, 60 lần/phút, mỗi lần tìm ghi nhật ký `ADMIN_SEARCH`. |

`GET /attempts/{id}/result` nay cho Moderator trở lên xem bài của người khác, đúng "Chủ, M" trong `02` mục 5.1. Nút "Xem" ở SCR27 mở thẳng trang kết quả sẵn có. Người học vẫn chỉ xem được bài của chính mình (404).

### 3.3 Chấm lại và sửa điểm

**Chấm lại:**
1. Chỉ áp dụng cho bài "Đã chấm" hoặc "Lỗi chấm AI" có phần Viết/Nói.
2. Xóa điểm Viết/Nói cũ.
3. Đưa lại vào hàng đợi các job chấm, cùng các job OCR/STT đang lỗi.
4. Riêng phần Nói: nếu còn bản ghi âm chưa chuyển xong thành chữ, job chấm Nói bị xóa và được tạo lại khi STT xong, đúng luồng gốc.

**Sửa điểm:**
1. Ghi điểm vào `skill_results` với `ai_generated = false`.
2. Lưu `feedback.override = {by, at, reason, comment}` và tính lại band Overall.
3. Bài "Lỗi chấm AI" chuyển sang "Đã chấm" khi mọi kỹ năng đều đã có điểm.
4. Ghi nhật ký `SCORE_OVERRIDE` kèm giá trị trước/sau.

### 3.4 Nhật ký hoạt động
Các nhóm hành động được ghi:

| Nhóm | Mã hành động |
|---|---|
| Có từ giai đoạn 1 | `ROLE_CHANGED`, `USER_LOCKED/UNLOCKED`, `SESSIONS_REVOKED`, `IP_BLOCKED/UNBLOCKED`, `SETTINGS_CHANGED`, `EXPORT`, `REPORT_*` |
| Mới thêm | `ADMIN_LOGIN` (thành công và thất bại, chỉ tài khoản Mod/Admin), `CONTENT_APPROVE/REJECT/REMOVE/RESTORE/ESCALATE`, `SCORE_OVERRIDE`, `ATTEMPT_REGRADE`, `ATTEMPT_DELETE`, `ADMIN_SEARCH` |

IP che 2 khối cuối (IPv4) hoặc chỉ giữ 2 nhóm đầu (IPv6). Nhật ký chỉ ghi thêm, không có API sửa hay xóa.

## 4. Màn hình

| Màn | Đường dẫn | Ghi chú |
|---|---|---|
| SCR24 Dashboard tiến độ (+ Trống) | `/tai-khoan/tien-do` | Tab thứ 4 của "Cài đặt tài khoản". Biểu đồ vẽ bằng SVG: trục 9/8/6/4/2/0 cách đều 41 px như Figma, đường #ff0000, vùng tô gradient. |
| SCR27 Bài thi đã nộp | `/quan-tri/bai-thi` | Ô trạng thái bấm được (lọc). `?status=AI_FAILED` mở sẵn tab lỗi. |
| SCR28 Báo cáo hệ thống | `/quan-tri/bao-cao/he-thong` | "Tùy chọn" dùng lịch DD08 sẵn có |
| SCR26 Nội dung đóng góp | `/quan-tri/bao-cao/dong-gop` | |
| Nhật ký hoạt động | `/quan-tri/bao-cao/nhat-ky` | Chỉ Admin |
| SCR46 Tổng quan | `/quan-tri/tong-quan` | Logo và `/quan-tri` dẫn về đây |
| DD13 Tìm kiếm quản trị | Ô tìm kiếm trên header | Chờ 400 ms sau khi ngừng gõ rồi mới tìm. Esc hoặc bấm ra ngoài để đóng. |
| Menu "Báo cáo" | Header quản trị | 3 mục theo 362:4604. Mục Nhật ký chỉ Admin thấy. |

Sửa thêm: tab đang mở của "Cài đặt tài khoản" không được tô viền ở bản xuất tĩnh vì đường dẫn có dấu "/" cuối. Đã chuẩn hóa đường dẫn.

## 5. Kiểm thử
`tests/Feature/Module5Test.php` có 5 bài, 179 khẳng định. Toàn bộ bộ kiểm thử có 42 bài, đều qua.
1. **SCR24:** trạng thái trống, so với kỳ trước, band theo kỹ năng, nhãn T2…CN, số điểm 30/13, phân tích + gợi ý dạng câu, mục tiêu, gợi ý đề chưa làm, lọc kỹ năng.
2. **SCR27:** phân quyền, tìm theo mã bài, đếm trạng thái, chấm lại (409 với bài chỉ có Nghe), sửa điểm (bắt buộc lý do, bước 0.5, bài lỗi chuyển thành đã chấm, người học thấy điểm mới, nhật ký trước/sau), Mod mở được kết quả, Excel và xóa chỉ Admin.
3. **Báo cáo:** beacon (cùng trình duyệt trong 30 phút tính 1 lượt), KPI tổng quan, 8 tuần, chia cột 7/5/13, tùy chọn 10 ngày, khoảng sai trả 400, xuất 4 loại Excel chỉ Admin.
4. **Nhật ký:** chỉ Admin, đăng nhập quản trị thất bại, lọc, IP đã che, đổi vai trò có trước/sau.
5. **DD13:** tối thiểu 2 ký tự, kết quả 3 nhóm.

## 6. Còn chờ chủ dự án
- Tệp đề thi thật và khóa API (`ANTHROPIC_API_KEY`, `ASSEMBLYAI_API_KEY`), như giai đoạn trước.
- Module tiếp theo theo đặc tả là **Module 6** (bạn bè, nhắn tin, thông báo).
