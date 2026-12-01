# 08 — Chuẩn bị xây dựng hệ thống (vòng 16, 29/11/2026)

Căn cứ: yêu cầu "xây dựng toàn bộ hệ thống" của chủ dự án và `CLAUDE.md`. Trước khi viết code, tôi rà các điểm còn mâu thuẫn và chủ dự án đã trả lời như dưới đây.

## A. Quyết định của chủ dự án

| Mã | Câu hỏi | Trả lời | Đã làm |
|---|---|---|---|
| C1 | Nút "Xóa bài thi" có trong Figma chưa? | (a) Dựng trên Figma trước | Kiểm tra lại thì nút đã có từ trước và đã được duyệt: SCR33 có nút Xóa `2014:390`, MD09 xác nhận `2014:535`, toast `2014:543`. Ghi chú "Figma chưa có" trong `docs/02` đã lỗi thời và đã sửa |
| C2 | Các trạng thái Figma không vẽ (tải, lỗi, 404…) | (b) Dựng bổ sung trên Figma để duyệt | Đã dựng 8 bản nháp (mục B) |
| C3 | 14 điểm tự chọn ở `docs/02` mục 12.2 | Áp dụng | Mục 12.2 đã chuyển thành quyết định chính thức |
| C4 | Nội dung Điều khoản (SCR48) chưa rà soát pháp lý | "Tạm thời để thành dạng href" | **Chưa rõ nghĩa**, đang chờ chủ dự án giải thích (mục C) |

## B. Bản nháp C2 trên Figma — section `2066:441` "[BẢN NHÁP – Claude] C2 · Trạng thái bổ sung (chờ duyệt)"

Quy tắc dựng: clone nguyên khung "trống" của SCR24 `271:850` (header A, khung viền nét đứt, kiểu chữ Heading2/Body1, nút Button Primary M, nút chatbot). Chỉ đổi chữ và icon (SVG cùng màu xám `#C0C0C0` của icon gốc).

| Mã | Node | Nội dung | Nút |
|---|---|---|---|
| ST01 | `2066:442` | Không tìm thấy trang (404) | "Về trang chủ" → SCR44 `2024:397` |
| ST02 | `2066:527` | Đã xảy ra lỗi (500) | "Thử lại" (tải lại trang, không có đích prototype) |
| ST03 | `2066:611` | Bạn không có quyền truy cập (403) | "Về trang chủ" → SCR44 |
| ST04 | `2066:695` | Đang tải dữ liệu… | — |
| ST05 | `2066:777` | SCR02 kèm thông báo "Tài khoản đã đăng nhập ở thiết bị khác. Vui lòng đăng nhập lại." (quy tắc 3 thiết bị, `docs/02` mục 3.2) | như SCR02 |
| ST06 | `2066:820` | SCR33 Lịch sử bài thi – Trống (KPI 0 / --) | "Làm bài thi thử ngay →" → Thi thử `182:599` |
| ST07 | `2066:976` | Toast "Mất kết nối mạng. Đang thử kết nối lại…" | — |
| ST08 | `2066:978` | Toast "Đã xảy ra lỗi. Vui lòng thử lại." | — |

Ghi chú kỹ thuật: lần đầu dùng `resize()` làm lệch nút chatbot vì ràng buộc (constraints) của con. Đã thay bằng bản clone nút chatbot gốc và dùng `resizeWithoutConstraints`.

## C. Còn chờ chủ dự án trả lời

- **C4.** "Để thành dạng href" có thể hiểu theo 2 cách: (1) giữ chữ "Điều khoản dịch vụ" là một liên kết `href` tới trang SCR48 như hiện tại, chỉ để chữ tạm; hoặc (2) bỏ nội dung SCR48, liên kết `href` thẳng tới một URL bên ngoài (URL nào?).
- **D1.** `DELETE /me/learning-data` (xóa toàn bộ dữ liệu học, mục 12.2 #1 vừa được áp dụng) chưa có giao diện ở bất kỳ màn nào. Theo C1 (a), có cần dựng trên Figma không, và đặt ở đâu?
- **D2.** Có 2 bản SCR33: bản gốc `254:980` (không có nút Xóa) và bản đã duyệt `2014:390` (có nút Xóa). 46 liên kết "Lịch sử" trên 44 màn vẫn trỏ về bản gốc. Đề xuất chuyển hết sang `2014:390`.
- **D3.** Màn hình cỡ giữa (tablet, khoảng 768–1279 px) chưa có thiết kế. Đề xuất: dùng bản máy tính co giãn theo chiều ngang; dưới 768 px dùng bản mobile M01–M05.
- **Kiến trúc và tên nhánh** (đề xuất ở vòng trước) chưa được xác nhận rõ.

## D. A-IELTS — so sánh mô hình (giá tra cứu 29/11/2026, cần kiểm tra lại trang giá chính thức trước khi ký hợp đồng)

Chi phí ước tính cho 1 bài Speaking khoảng 12 phút ghi âm và 1 bài Writing (khoảng 3k token vào, 1,5k token ra):

| Phương án | Speaking | Writing | Ưu | Nhược |
|---|---|---|---|---|
| A. STT giá rẻ (AssemblyAI ≈ 0,0025 USD/phút hoặc Deepgram Nova-3 ≈ 0,0043 USD/phút, có thời điểm từng từ) + Claude Haiku 5.5 chấm | ≈ 0,03–0,05 USD | ≈ 0,001 USD | Rẻ nhất | Pronunciation chỉ suy ra gián tiếp từ độ tin cậy từng từ |
| B. Như A, chấm bằng Claude Sonnet 5.5 | ≈ 0,05–0,07 USD | ≈ 0,02 USD | Chấm ổn định hơn | Đắt hơn khoảng 20 lần ở phần chấm |
| C. Thêm Azure Pronunciation Assessment (≈ 0,30 USD/giờ mỗi tính năng, chưa xác nhận giá US) | +≈ 0,06 USD | — | Có điểm phát âm theo âm vị, khách quan nhất cho tiêu chí Pronunciation | Thêm một nhà cung cấp |
| D. Mô hình nghe âm thanh trực tiếp (Gemini Flash, ≈ 0,75–1,5 USD/1M token, âm thanh = 25 token/giây) | ≈ 0,02–0,03 USD | (dùng mô hình khác) | Một lần gọi, "nghe" được ngữ điệu | Giá đang khuyến mãi tới 31/12/2026; nhiều nguồn giá mâu thuẫn |

Đề xuất: A làm mặc định, chấm Writing và Speaking bằng **Haiku 5.5**. Sau đó đo trên 30–50 bài có band chuẩn: nếu lệch quá ±0,5 band thì chuyển sang Sonnet 5.5 (phương án B). Tiêu chí Pronunciation thì bật thêm C nếu ngân sách cho phép.

Nguồn: futureagi.com (so sánh STT 2026), convertaudiototext.com (bảng giá STT 2026), azure.cn (giá Pronunciation Assessment), cloud.google.com/vertex-ai/generative-ai/pricing, arxiv.org/abs/2603.06424 (chấm IELTS bằng LLM).

## E. Trả lời vòng 17 (29/11/2026)

| Mục | Quyết định | Áp dụng |
|---|---|---|
| C4 | Điều khoản là **nội dung bên ngoài** | Liên kết "Điều khoản dịch vụ" là `href` tới URL ngoài, cấu hình bằng biến môi trường `NEXT_PUBLIC_TERMS_URL` (chủ dự án cung cấp URL). SCR48 không hiển thị nội dung tự soạn |
| D1 | **Bỏ** chức năng xóa toàn bộ dữ liệu học | Xóa `DELETE /me/learning-data` khỏi đặc tả. Người học vẫn xóa được **từng bài** (SCR33 + MD09) |
| D2 | Đồng ý | 50 liên kết "Lịch sử" đã chuyển từ `254:980` sang `2014:390`. Bỏ liên kết tự trỏ trong `2014:390` (tab đang chọn) |
| D3 | Đồng ý | ≥1280 px: bản máy tính; 768–1279 px: bản máy tính co giãn ngang; <768 px: bản mobile M01–M05 |
| Kiến trúc | Đồng ý | pnpm monorepo · Next.js · NestJS · PostgreSQL + Prisma · Redis + BullMQ · MinIO (S3) · Socket.IO · Docker Compose. Nhánh `feature/system-build` |
| A-IELTS | STT giá rẻ + Claude Haiku 5.5 | Nhà cung cấp STT viết dạng cắm được (interface). Mặc định **AssemblyAI** vì rẻ nhất trong 2 lựa chọn; đổi sang Deepgram bằng biến môi trường `STT_PROVIDER` |

ST01–ST08 (mục B) **vẫn chờ duyệt**. Code các trạng thái này sẽ làm sau khi duyệt.
