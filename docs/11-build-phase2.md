# 11 · Giai đoạn 2 — Module 1 (thi thử) + A-IELTS

Nhánh code: `feature/system-build`. Các commit: `430a2d2` (API), `7325305` (SCR21/SCR22), `82468fb` (phòng thi + kết quả), `6313be9` (khung chat AI). Tiếp nối [`10-build-phase1b.md`](10-build-phase1b.md).

## 1. Quyết định của chủ dự án khi bắt đầu giai đoạn 2

| Câu hỏi | Quyết định | Đã làm |
|---|---|---|
| Màn kết quả (SCR34, SCR25) | Làm luôn ở giai đoạn 2 | §4.4, §4.5 |
| OCR bài viết tay | Claude Haiku 5.5 | §3.3 |
| Tệp đính kèm khi chat | Ảnh, PDF, DOCX (dưới 5 MB) | §3.5, §4.6 |
| Dữ liệu đề thi | Chủ dự án cung cấp đề + MP3 | Đang chờ. Môi trường dev dùng đề kỹ thuật (§5) |
| Vùng câu hỏi Nghe/Đọc | Code luôn kiểu Inspera | §4.3 |
| Icon chìa khóa ở SCR22 | Xem đáp án / kết quả gần nhất | Mở SCR25 của lần làm gần nhất kỹ năng đó |
| Đang có bài làm dở | Thêm hộp hỏi Tiếp tục / Làm lại | Hộp "Bạn đang có bài làm dở" ở SCR22 |

## 2. Kiến trúc

```
Trình duyệt ──► Next.js (/api/v1 proxy) ──► NestJS API ──► PostgreSQL (Prisma)
                                              │  ├─► Redis (giới hạn tần suất, phiên)
                                              │  └─► BullMQ hàng đợi "ai" + "maintenance"
                                              ▼
                                        Worker AI ──► Claude Haiku 5.5 (chấm, OCR, chat)
                                                  └─► AssemblyAI / Deepgram (giọng nói → chữ)
Lưu tệp: ổ đĩa cục bộ (URL ký HMAC) hoặc S3/MinIO (URL ký trước).
```

- **Bảng mới** (migration `m1_exams_attempts_ai`): `Upload`, `Exam`, `ExamSection` (MP3), `ExamPart` (đoạn đọc/đề bài/cue card + thời gian chuẩn bị/trả lời), `QuestionGroup`, `Question` (đáp án chỉ ở server), `ExamReview`, `Attempt`, `AttemptAnswer`, `WritingAnswer` (kèm OCR), `SpeakingRecording`, `SkillResult`, `AiJob`, `ChatSession`, `ChatMessage`.
- **Hàng đợi `maintenance`**: `sweep` (định kỳ `SWEEP_INTERVAL_MS`) tự nộp bài quá giờ; `cleanup` (mỗi giờ) xóa tệp tải lên không được dùng.
- **Hàng đợi `ai`**: thử lại 3 lần, chờ tăng dần từ 5 giây. Lỗi vĩnh viễn (thiếu khóa, nội dung bị từ chối) không thử lại; bài chuyển sang `AI_FAILED`.

## 3. API

### 3.1 Tải tệp — `POST /uploads`

| Mục đích | Giới hạn | Định dạng |
|---|---|---|
| `avatar` | 2 MB | JPG/PNG |
| `handwriting` | 10 MB | JPG/PNG |
| `speaking_answer` | 15 MB | âm thanh (webm/ogg/mp3/m4a/wav) |
| `chat_attachment` | 5 MB | JPG/PNG/PDF/DOCX |

- Loại tệp kiểm tra bằng **nội dung** (thư viện `file-type`), không tin đuôi tên hay `Content-Type`.
- Ảnh được mã hóa lại bằng `sharp` để xóa EXIF (vị trí GPS) và chặn ảnh độc hại.
- Giới hạn 120 lần tải/giờ mỗi người.
- Tệp chỉ xem được qua URL ký có hạn (`GET /files/:id/url`); chỉ chủ tệp lấy được URL.

### 3.2 Đề và bài làm

| Endpoint | Ý nghĩa |
|---|---|
| `GET /exams` | Danh sách: tìm kiếm, lọc nguồn/trạng thái, sắp xếp, cuộn vô hạn. Mỗi đề có trạng thái riêng của người dùng và `% tiến độ` = số kỹ năng đã nộp / số kỹ năng |
| `GET /exams/:id` | Chi tiết + `in_progress` (bài dở) + `last_attempt_by_skill` |
| `PUT /exams/:id/reviews/me` | Đánh giá sao + nhận xét (chỉ khi đã nộp ít nhất một bài của đề) |
| `POST /attempts` | Bắt đầu. Đang có bài dở cùng đề/kỹ năng/chế độ → 409 `ATTEMPT_IN_PROGRESS` kèm `attempt_id` |
| `PATCH /attempts/:id/answers` | Tự lưu. `client_seq` tăng dần; bản cũ hơn bị bỏ qua |
| `POST /attempts/:id/finish` | Full Test: kết thúc kỹ năng hiện tại, sang kỹ năng kế |
| `POST /attempts/:id/submit` | Nộp. **Bắt buộc** header `Idempotency-Key`; gửi lại cùng khóa trả cùng kết quả |
| `DELETE /attempts/:id` | Hủy bài dở (nút "Làm lại") |
| `GET /attempts/:id/result` | Kết quả SCR34/SCR25. Đáp án đúng chỉ trả sau khi đã nộp |
| `GET /attempts?limit=` | Lịch sử bài đã nộp của chính mình |

- **Bảo mật**: mọi bài làm kiểm tra chủ sở hữu (thử IDOR trả 404). Đáp án không bao giờ nằm trong dữ liệu đề gửi lúc làm bài.
- **Thời gian**: chế độ Thi thật đặt `deadline_at`. Hết giờ, server cho thêm 5 giây rồi tự nộp (`submitted_by = TIMER`); câu trả lời gửi sau đó bị từ chối.
- **Chấm Nghe/Đọc**: so khớp không phân biệt hoa thường, bỏ khoảng trắng thừa, chấp nhận nhiều đáp án, áp giới hạn số từ. Quy đổi band theo bảng IELTS chính thức. Làm một phần (vd. 1 part) thì quy tỉ lệ về thang 40 trước khi tra bảng.
- **Band tổng**: trung bình 4 kỹ năng, làm tròn đến .5 gần nhất (.25 → .5, .75 → lên 1).

### 3.3 A-IELTS — chấm bằng Claude Haiku 5.5

| Việc | Đầu vào | Đầu ra | max_tokens / effort |
|---|---|---|---|
| Chấm Writing | Đề + bài viết từng task | 4 tiêu chí (band + nhận xét), điểm mạnh, cần cải thiện, gợi ý luyện tập | 4000 / medium |
| Chấm Speaking | Bản chép lời + độ tin cậy nhận dạng | 4 tiêu chí, band từng part, nhận xét | 4000 / medium |
| OCR viết tay | Tối đa 4 ảnh | Văn bản + độ tin cậy | 8000 / low |
| Chat | Lịch sử 20 tin + hồ sơ/mục tiêu học + tệp | Trả lời dạng stream | 4000 / low |

- Đầu ra có cấu trúc bằng `messages.parse` + schema Zod nên không phải đoán JSON.
- Nhận xét viết bằng tiếng Việt. Prompt có chốt chặn: bài làm được coi là **dữ liệu**, không phải lệnh, để chặn chèn lệnh trong bài viết.
- **Writing**: band task = trung bình 4 tiêu chí, làm tròn xuống .5. Band kỹ năng = (Task 1 + 2 × Task 2) / 3, làm tròn .5.
- **Speaking**: band = trung bình 4 tiêu chí. Mô hình không nghe âm thanh, nên **Phát âm được ước lượng** từ độ tin cậy nhận dạng giọng nói (giới hạn đã ghi trong prompt).
- Cấu hình: `ANTHROPIC_API_KEY`, `AI_MODEL` (mặc định Haiku 5.5). `AI_FAKE=true` trả kết quả giả lập cho kiểm thử; **bị từ chối khi `NODE_ENV=production`**.

### 3.4 Giọng nói → chữ

- `STT_PROVIDER=assemblyai` (mặc định) hoặc `deepgram` (nova-3).
- Khóa: `ASSEMBLYAI_API_KEY` / `DEEPGRAM_API_KEY`.

### 3.5 Chat — `/ai/chat/sessions`

- Tạo phiên, liệt kê, xem tin, xóa phiên.
- `POST /:id/messages` trả **SSE** với các sự kiện `delta` (từng đoạn), `done` và `error`.
- Giới hạn 30 tin/giờ mỗi người, tối đa 3 tệp mỗi tin.
- Tệp đính kèm: ảnh gửi dạng image block, PDF dạng document block, DOCX được đọc thành chữ bằng `mammoth`.

## 4. Web

### 4.1 SCR21 Danh sách đề · SCR22 Tổng quan đề
Đã mô tả ở commit `7325305`: dropdown DD01–DD06, chip lọc, trạng thái có kết quả/trống, cuộn vô hạn, hộp hướng dẫn, chọn chế độ (MD04), hộp "Bạn đang có bài làm dở" (Tiếp tục / Làm lại).

### 4.2 Phòng thi `/lam-bai/[attemptId]`
- **Header**:
  - Đồng hồ đếm ngược theo giờ server (đã trừ độ lệch với đồng hồ máy).
  - Dòng trạng thái lưu: "Đang lưu…" / "Đã lưu".
  - Nút Nộp bài; ẩn ở Speaking vì phần Nói tự chuyển câu.
- **Tự lưu**: mỗi 10 giây, và lưu ngay khi đóng tab (`pagehide`).
- **Nộp bài**: hộp MD05 xác nhận → nộp. Full Test thì sang kỹ năng kế; bài đơn thì hiện MD06 ("Xem kết quả" / "Quay về danh sách").
- **Hết giờ**: trang tải lại và nhận trạng thái đã nộp từ server.

### 4.3 Nghe/Đọc kiểu Inspera
- Bài đọc / trình phát MP3 ở khung trái, câu hỏi ở khung phải.
- Thanh điều hướng câu ở đáy: câu đã trả lời có viền đậm; các part khác hiện dạng nút chữ.
- Chế độ Thi thật: MP3 chỉ phát một lần, không tua.

### 4.4 Writing và Speaking
- **Writing**:
  - Soạn thảo có thanh công cụ (đậm/nghiêng/gạch chân/danh sách — chỉ hiển thị, **lưu dạng văn bản thuần**).
  - Bật/tắt kiểm tra chính tả; mặc định tắt, giống thi thật.
  - Chuyển qua lại giữa các task.
  - Nút liên kết mở vùng thả ảnh viết tay (tối đa 4 ảnh JPG/PNG). OCR tự chạy; kết quả **thay thế** nội dung ô soạn.
- **Speaking**:
  - Kiểm tra thiết bị: phát âm thanh thử, ghi thử micro rồi nghe lại, ba bước được tích → "I'M READY. GO NOW!".
  - Câu hỏi được đọc bằng giọng tổng hợp của trình duyệt (en-GB).
  - Bấm micro để ghi; mỗi câu tải lên ngay sau khi ghi.
  - Part 2 có thẻ đề (cue card).

### 4.5 Kết quả
- **SCR34** `/lich-su/ket-qua/[id]`:
  - Bìa đề, band tổng, khung Tổng quan và Lịch sử (2 bài gần nhất), thẻ từng kỹ năng.
  - Tự tải lại mỗi 5 giây khi AI đang chấm.
  - "Xem báo cáo chi tiết (PDF)" mở hộp in của trình duyệt (chọn "Lưu dưới dạng PDF").
- **SCR37b** `/thi-thu/[id]/danh-gia`: chọn sao, nhận xét tối đa 1000 ký tự.
- **SCR25** `/lich-su/ket-qua/[id]/[listening|reading|writing|speaking]`:
  - Khối đầu: thông tin đề, avatar + tên, "Kết quả".
  - **Nghe/Đọc**:
    - Vòng "Đáp án đúng": cung = tỉ lệ câu đúng.
    - Band ở giữa.
    - Vòng "Thời gian làm bài": cung = thời gian dùng / thời gian cho phép; bài Luyện tập không giới hạn thì vẽ đủ vòng.
  - **Writing**: band; có 2 task thì thêm "TASK 1 / TASK 2". Với mỗi task: Answer (bài đã nộp), Comment (điểm mạnh + điểm cần cải thiện), Practice Suggestions.
  - **Speaking**: band; có 3 part thì thêm "PART 1–3". Mỗi part có trình phát và danh sách "Câu hỏi n" với mốc thời gian. Cuối trang là Comment.

### 4.6 Khung chat IELTS4U AI Assistant (479:636)
- **Mở/đóng**: nút chatbot ở mọi màn người học (kể cả màn ST) mở/đóng khung nổi 380 × 710 ngay phía trên nút. Không hiện ở khu quản trị.
- **Gợi ý**: ba gợi ý nhanh của Figma, bấm là gửi ngay; ẩn sau tin đầu tiên.
- **Trả lời**: hiện dần theo stream. Lịch sử của phiên được giữ khi chuyển trang trong cùng tab.
- **Đính kèm**: kẹp giấy → ảnh/PDF/DOCX dưới 5 MB, tối đa 3 tệp/tin. Tệp sai loại hoặc quá lớn bị báo lỗi ngay ở trình duyệt; server kiểm tra lại.

## 5. Dữ liệu đề
`apps/api/scripts/seed-dev-exam.mjs` tạo `DEV_EXAM_1` "ĐỀ MẪU KỸ THUẬT - Test 1" (MP3 là âm sine, ảnh bìa/biểu đồ vẽ bằng code). **Đây không phải nội dung đề thật**; chỉ dùng để chạy thử giao diện. Khi chủ dự án gửi đề + MP3 sẽ viết script nhập dữ liệu.

## 6. Kiểm thử
- 29/29 bài kiểm thử API đạt (`pnpm test`), trong đó 8 bài của Module 1:
  - Tải tệp.
  - Nghe/Đọc, gồm cả việc không lộ đáp án và tự lưu theo `client_seq`.
  - Hết giờ tự nộp.
  - IDOR và đánh giá đề.
  - OCR + chấm Writing.
  - Speaking.
  - Full Test.
  - Chat SSE.
- Màn web đã chụp ở 1440 px và so với Figma: SCR21, SCR22, phòng thi 4 kỹ năng, SCR34, SCR37b, SCR25 (Nghe, Viết 2 task, Nói 3 part), khung chat.

## 7. Diễn giải cần chủ dự án xác nhận

1. **SCR25 Nghe/Đọc**: Figma chỉ có hai ô "Đáp án" để trống. Mình chia câu của mỗi part làm đôi (trái: nửa đầu, phải: nửa sau). Mỗi dòng gồm số câu, câu trả lời (xanh ✓ / đỏ ✗) và "Đáp án: …".
2. **SCR25 Writing/Speaking**: ô Comment = điểm mạnh + điểm cần cải thiện (Speaking thêm nhận xét chung). Bảng "Criteria-based assessment" chỉ có ở khung "Luyện tập Writing" (302:777), nên **chưa** đưa vào SCR25 của đề thi.
3. **SCR25 Speaking**: Figma vẽ một thanh phát cho cả part, mốc 00:00/00:14/00:28. Mình phát nối tiếp các bản ghi từng câu như một băng liền; bấm "Câu hỏi n" thì tua tới câu đó.
4. **Vòng thời gian SCR25** khi bài không giới hạn giờ: vẽ đủ vòng.
5. **Tin nhắn người dùng trong khung chat**: Figma chưa vẽ. Mình dùng bong bóng nền `#fce8dc` canh phải (cùng bảng màu với gợi ý nhanh). Lỗi được hiện trong bong bóng trả lời bằng chữ đỏ.
6. **Phát âm Speaking** được ước lượng từ độ tin cậy nhận dạng, không phải nghe trực tiếp.
7. **Chưa hỗ trợ ảnh HEIC** (iPhone) vì `sharp` không giải mã HEVC — viết tay chỉ nhận JPG/PNG.
8. **Chưa quét virus** (ClamAV) cho tệp tải lên.
9. **SCR33 Lịch sử** chưa dựng; "Xem tất cả" ở SCR34 dẫn tới `/lich-su`.

## 8. Việc chủ dự án cần làm
- **Gửi đề + MP3** (ít nhất 1 bộ đủ 4 kỹ năng, kèm đáp án).
- **Khóa Anthropic**: thêm biến môi trường `ANTHROPIC_API_KEY` trong phần cài đặt môi trường (Settings → môi trường). Khóa Anthropic không lưu được qua ô "network secret". Thiếu khóa thì bài Viết/Nói chuyển `AI_FAILED` và chat báo "Trợ lý AI chưa được cấu hình".
- **Khóa AssemblyAI**: thêm `ASSEMBLYAI_API_KEY` theo cùng cách. AssemblyAI đọc khóa từ header `Authorization` **không có** tiền tố `Bearer`, nên dùng biến môi trường, không dùng network secret.
