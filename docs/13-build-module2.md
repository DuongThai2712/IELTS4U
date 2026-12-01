# 13 · Giai đoạn 3 — Module 2: ngân hàng đề, nội dung đóng góp, diễn đàn, khóa học

Nhánh code: `feature/system-build`, PR [DuongThai2712/IELTS4U#1](https://github.com/DuongThai2712/IELTS4U/pull/1). Tài liệu này tiếp nối [`12-php-migration-round21.md`](12-php-migration-round21.md).

| Commit | Nội dung |
|---|---|
| `84fad91` | Backend: đóng góp, kiểm duyệt, thư viện, diễn đàn, báo cáo vi phạm, khóa học (HLS, flashcard) |
| `70705c5` | Web: Đóng góp của tôi, thêm/sửa tài liệu, hàng chờ duyệt, xem xét, soạn đề có cấu trúc |
| `ff0fde8` | Web: thư viện nội dung, bài đăng (quản trị), báo cáo vi phạm; Gửi Admin duyệt |
| `16e82fc` | Web: diễn đàn (SCR41/42), báo cáo vi phạm MD11, hashtag bài đăng |
| `bb010d6` | Khóa học: lịch ôn thẻ 4 mức, phiên âm và từ đồng nghĩa cho thẻ, lọc kỹ năng, ẩn khóa đã gỡ |
| `4843584` | Web: quản lý khóa học (SCR45, SCR40), học khóa học (SCR35–37), flashcard SCR43, trình phát HLS |
| `ed6fce1` | Kiểm thử bổ sung; lọc hashtag không phân biệt hoa/thường |
| `18c8248` | Vòng 23: bỏ mức "Đã thuộc"; ô phiên âm, nghĩa, từ đồng nghĩa luôn hiện |

## 1. Quyết định của chủ dự án trước khi làm

| # | Câu hỏi | Quyết định |
|---|---|---|
| 1 | Câu hỏi và bài mẫu đã duyệt được dùng ở đâu? "Lượt dùng" là gì? | Dùng **trong khóa học**: Mod/Admin chèn từ thư viện vào bài học loại Bài tập. "Lượt dùng" là số người học đã làm bài tập có chứa nội dung đó (đếm lần hoàn thành đầu tiên). |
| 2 | Màn Báo cáo vi phạm đang có nút "+ Soạn bài đăng" và bộ lọc của màn bài đăng | Bỏ nút. Bộ lọc mới: **Loại đối tượng · Lý do · Sắp xếp**. |
| 3 | Video bài giảng | **HLS như đặc tả**: tải lên theo từng phần, ffmpeg chuyển mã trong hàng đợi. |

## 2. Mô hình dữ liệu

### 2.1 Bảng mới (migration `2026_12_01_000002` → `000007`)

| Bảng | Vai trò |
|---|---|
| `contents` | Mọi nội dung đóng góp: `type` ∈ EXAM, QUESTION, SAMPLE_ANSWER, POST, COURSE. Có `status`, `version` (khóa lạc quan qua ETag/If-Match), `author_role`, `locked_by`/`locked_until` (khóa xem xét), `escalated_by`, `usage_count`, `structured_content` (JSON đề có cấu trúc). |
| `content_events` | Nhật ký: tạo, gửi, rút, duyệt, từ chối, gỡ, khôi phục, chuyển Admin. Dùng cho dòng thời gian ở SCR-15 và cho thống kê Module 5. |
| `tags`, `content_tags` | Nhãn thư viện do Mod quản lý. |
| `posts`, `comments`, `likes` | Diễn đàn. `posts.hashtags` (JSON) được tách tự động từ nội dung. |
| `reports` | Báo cáo vi phạm, gom theo cặp (loại đối tượng, id). |
| `courses`, `chapters`, `lessons` | Khóa học → chương → bài (VIDEO, READING, EXERCISE, FLASHCARD_SET). `courses.revision_of` cho bản sửa của khóa đã xuất bản. |
| `videos` | Tệp gốc, trạng thái UPLOADING → PROCESSING → READY/FAILED, % tiến độ, thời lượng. |
| `flashcards`, `card_reviews` | Thẻ (mặt trước/sau, ví dụ, `phonetic`, `synonyms`) và lịch ôn của từng người. |
| `enrollments`, `lesson_progress`, `course_reviews` | Ghi danh, tiến độ từng bài, đánh giá sao (có cờ "nổi bật"). |

### 2.2 Trạng thái nội dung (đúng hướng dẫn IS207)

```
DRAFT ──gửi──► PENDING ──duyệt──► APPROVED ──gỡ──► REMOVED ──khôi phục──► APPROVED
  ▲               │  └──từ chối──► REJECTED ──sửa──► DRAFT
  └────rút────────┘
```

* Sửa nội dung đã duyệt thì tạo **bản sửa** (`revise`). Bản gốc vẫn hiển thị cho tới khi bản sửa được duyệt; khi duyệt, bản sửa ghi đè bản gốc.
* Xóa nội dung đã duyệt phải gửi `confirm_unpublish=1`, thể hiện người đóng góp đã xác nhận việc gỡ (SCR31).
* Mọi thao tác đổi trạng thái kiểm tra `version`. Hai Mod cùng duyệt một tài liệu thì chỉ người đầu tiên thành công, người sau nhận 409.

## 3. Phân quyền

| Thao tác | User | Contributor | Moderator | Admin |
|---|---|---|---|---|
| Đọc diễn đàn, bình luận, thích, báo cáo vi phạm | ✓ | ✓ | ✓ | ✓ |
| Đăng ký và học khóa học, ôn flashcard, đánh giá | ✓ | ✓ | ✓ | ✓ |
| Tạo, sửa, gửi, rút, xóa đóng góp **của mình** | — | ✓ | ✓ | ✓ |
| Soạn khóa học | — | khóa của mình | mọi khóa | mọi khóa |
| Duyệt / từ chối nội dung của Contributor | — | — | ✓ | ✓ |
| Duyệt nội dung của Moderator | — | — | — | ✓ |
| Duyệt nội dung đã "Gửi Admin duyệt" | — | — | — | ✓ |
| Xuất bản khóa học | — | — | — | ✓ |
| Thư viện, nhãn, bài đăng quản trị, xử lý báo cáo | — | — | ✓ | ✓ |

Không ai duyệt được nội dung của chính mình (lỗi `CANNOT_REVIEW_OWN_LEVEL`). Hàng chờ của Moderator ẩn nội dung đã chuyển Admin.

## 4. API (tiền tố `/api/v1`)

### 4.1 Người đóng góp (`auth.api:CONTRIBUTOR`)
`GET/POST /contributions`, `GET/PATCH/DELETE /contributions/{id}`, `POST /contributions/{id}/submit|withdraw|revise`. Loại COURSE trả `USE_COURSE_EDITOR`: khóa học có trình soạn riêng (mục 6).

### 4.2 Kiểm duyệt (`auth.api:MODERATOR`, tiền tố `/mod`)
* `GET queue`: lọc theo loại, kỹ năng, người gửi; trả `counts_by_type` cho thẻ thống kê SCR-14.
* `GET contents/{id}`: mở thì khóa tài liệu 10 phút cho người xem. Người khác mở cùng lúc thấy "đang được xem bởi …".
* `POST contents/{id}/approve | reject | escalate`. Từ chối bắt buộc có `reason_code` và nhận xét ≥ 10 ký tự.
* `PUT contents/{id}/structured`: soạn đề có cấu trúc (SCR38). `POST|GET contents/{id}/ai-parse`: AI đọc tệp đính kèm và dựng nháp cấu trúc; Mod luôn phải xem lại.
* Thư viện: `GET library`, `POST library/{id}/remove|restore`, `PUT library/{id}/tags`. Nhãn: `GET/POST tags`, `PATCH/DELETE tags/{id}`.
* Bài đăng: `GET/POST posts`, `GET/PATCH/DELETE posts/{id}`, `POST posts/{id}/pin|unpin|lock-comments`.
* Báo cáo: `GET reports`, `GET reports/{type}/{id}`, `POST reports/{type}/{id}/resolve` với `action` ∈ DISMISS, REMOVE_CONTENT, WARN_AUTHOR.
* `PUT courses/{id}/reviews/{userId}/feature`: đánh dấu đánh giá nổi bật.

### 4.3 Soạn khóa học (`auth.api:CONTRIBUTOR`, tiền tố `/mod`)
Khóa học: `courses` (CRUD), `courses/{id}/submit|withdraw|publish|revise`, `PUT courses/{id}/order`. Chương và bài: `courses/{id}/chapters`, `chapters/{id}`, `chapters/{id}/lessons`, `lessons/{id}`. Thẻ: `PUT lessons/{id}/cards`, `POST lessons/{id}/cards/import` (CSV). Video: `POST videos`, `PUT videos/{id}/chunk?offset=`, `GET/DELETE videos/{id}`.

### 4.4 Người học
`GET posts?category&q&tag`, `GET posts/tags`, `GET posts/{id}` (kèm thời gian đọc, thống kê tác giả, 3 bài liên quan), bình luận và trả lời, `PUT/DELETE {posts|comments}/{id}/like`, `POST reports`.
`GET courses`, `GET me/courses`, `GET courses/{id}`, `POST courses/{id}/enroll`, `GET courses/{id}/lessons/{lessonId}`, `PUT …/progress`, `POST …/check`, `GET me/flashcards/due`, `POST flashcards/{cardId}/review`, `GET courses/{id}/reviews`, `PUT courses/{id}/reviews/me`.
`GET videos/{id}/hls/{file}` là route công khai có chữ ký (mục 6.3).

## 5. Diễn đàn và báo cáo vi phạm

* Nội dung bài và bình luận viết bằng Markdown và được lọc sạch HTML (`ContentService::markdown`): bỏ `<script>`, thuộc tính sự kiện và URL `javascript:`.
* Hashtag: chuỗi `#từ` (2–30 ký tự chữ, số, gạch dưới; không lấy `&#…;` hay đường dẫn) được tách khi lưu. Lọc theo `tag` không phân biệt hoa/thường. `GET posts/tags` trả 8 thẻ dùng nhiều nhất trong 90 ngày.
* Thích là thao tác idempotent: bấm lặp không đếm hai lần. Bài bị khóa bình luận thì trả 403.
* Báo cáo: không báo cáo nội dung của chính mình, mỗi người chỉ báo cáo một đối tượng một lần (409). Mỗi loại đối tượng có bộ lý do riêng (`REASONS_FOR`), xem mục 9, ý 1.

## 6. Khóa học

### 6.1 Vòng đời
Khóa học dùng chung trạng thái với `contents`. Gửi duyệt tạo một bản ghi `contents` loại COURSE để vào hàng chờ chung. Trước khi gửi, `assertComplete` kiểm tra:
* có ít nhất một chương, chương nào cũng có bài;
* video đã ở trạng thái READY;
* bài tập có câu hỏi, flashcard có thẻ.

Admin xuất bản. Sửa khóa đã xuất bản thì tạo bản sửa (`revise`). Khi bản sửa được duyệt, `merge` ghép vào khóa gốc và giữ nguyên tiến độ của người học. Xóa khóa đã có người đăng ký thì chuyển sang ARCHIVED, và khóa ARCHIVED bị ẩn với mọi người, kể cả người đã đăng ký (MD14).

### 6.2 Bài học
* **Video**: phụ đề WebVTT tùy chọn, tệp đính kèm, lưu vị trí xem. Xem tới cuối thì tính là hoàn thành.
* **Bài đọc**: Markdown, ước lượng số phút đọc. Bấm "Bài tiếp theo" thì tính là đã đọc.
* **Bài tập**: câu hỏi tự soạn (MCQ, nhiều lựa chọn, TFNG/YNNG, điền từ) cộng nội dung chèn từ thư viện (chỉ Mod/Admin, chỉ nội dung APPROVED). Đáp án không gửi xuống trình duyệt trước khi nộp.
* **Flashcard**: thêm thẻ tay hoặc nhập CSV với các cột `front, back, example, phonetic, synonyms`, trong đó từ đồng nghĩa cách nhau bằng `;`. Dòng lỗi được báo riêng.
* Được đổi loại bài. Khi đổi, dữ liệu riêng của loại cũ bị xóa (ví dụ đổi từ flashcard sang bài đọc thì xóa thẻ).

### 6.3 Video HLS
1. `POST videos` khai báo tên và kích thước (tối đa 2 GB). Trình duyệt gửi từng phần 8 MB bằng `PUT videos/{id}/chunk?offset=`. Đứt mạng thì tiếp tục từ `offset` mà máy chủ báo lại.
2. Đủ byte thì job `TranscodeVideo` (hàng đợi `video`) chạy ffmpeg: H.264 CRF 23, tối đa 720p, AAC 128k, đoạn 6 giây, playlist VOD. Tiến độ phần trăm được ghi vào `videos.progress`. Đã kiểm tra đầu-cuối với ffmpeg thật.
3. Người học nhận `hls_url` có chữ ký HMAC (video, người dùng, hạn 3 giờ). Playlist được viết lại để mỗi đoạn `.ts` mang cùng chữ ký. Sai chữ ký hoặc hết hạn thì trả 403. Lý do dùng URL ký thay JWT: thẻ `<video>` và hls.js không gửi được header `Authorization`.
4. Web phát bằng hls.js 1.5.20. Safari dùng HLS gốc.

### 6.4 Lịch ôn flashcard (`App\Services\Courses\Srs`, kiểu SM-2 / Anki)

| Mức | Thẻ mới | Thẻ đang ôn | Hệ số dễ |
|---|---|---|---|
| Học lại (phím 1) | 1 phút | 1 phút, về lại học | −0.20 |
| Khó (2) | 6 phút | khoảng cách × 1.2 | −0.15 |
| Tốt (3) | 1 ngày | khoảng cách × hệ số | — |
| Dễ (4) | 4 ngày | khoảng cách × hệ số × 1.3 | +0.15 |

* Hệ số dễ bắt đầu ở 2.5, tối thiểu 1.3.
* Thẻ chỉ có 2 trạng thái: **Mới** (chưa ôn) và **Đang học** (đã ôn ít nhất một lần). Chủ dự án bỏ mức "Đã thuộc" ở vòng 23.
* Nút nào cũng hiện trước khoảng cách sẽ áp dụng, ví dụ "1 ngày · phím 3".
* Space để lật thẻ. "Nghe phát âm" dùng tệp âm thanh nếu có, nếu không thì dùng `speechSynthesis` của trình duyệt.

## 7. Màn hình web

| Màn | Đường dẫn |
|---|---|
| Đóng góp của tôi · SCR29/30 thêm/sửa · SCR31 xóa | `/dong-gop`, `/dong-gop/them`, `/dong-gop/sua/{id}` |
| SCR40 soạn khóa học (Contributor) | `/dong-gop/khoa-hoc/{id}` |
| SCR-14 hàng chờ duyệt | `/quan-tri/noi-dung/hang-cho` |
| SCR-15 xem xét + SCR32 từ chối/duyệt + MD-07 | `/quan-tri/noi-dung/xem/{id}` |
| SCR38 soạn đề có cấu trúc | `/quan-tri/noi-dung/soan-de/{id}` |
| Thư viện nội dung | `/quan-tri/noi-dung/thu-vien` |
| Bài đăng (quản trị) | `/quan-tri/noi-dung/bai-dang` |
| Báo cáo vi phạm | `/quan-tri/noi-dung/bao-cao-vi-pham` |
| SCR45 quản lý khóa học · MD14 xóa | `/quan-tri/noi-dung/khoa-hoc` |
| SCR40 soạn khóa học (Mod/Admin) | `/quan-tri/noi-dung/khoa-hoc/{id}` |
| SCR41 diễn đàn · SCR42 bài viết · MD11 báo cáo | `/dien-dan`, `/dien-dan/{id}` |
| SCR35 danh mục khóa học | `/khoa-hoc` |
| Chi tiết khóa (Giới thiệu / Nội dung / Đánh giá) | `/khoa-hoc/{id}` |
| SCR36 học bài · SCR43 flashcard | `/khoa-hoc/{id}/bai/{lessonId}` |
| SCR37 đánh giá khóa học | `/khoa-hoc/{id}/danh-gia` |

Các trang có tham số được xuất tĩnh với tham số giữ chỗ `_`. `WebAppController` ánh xạ URL thật về bản HTML đó, và trang đọc id từ đường dẫn (`usePathSegment`). Biểu tượng Figma nằm ở `apps/web/public/figma/m2/`.

## 8. Kiểm thử

`tests/Feature/Module2Test.php` có 5 bài kiểm thử đầu-cuối. Toàn bộ bộ kiểm thử hiện có 37 bài, 616 khẳng định, tất cả đều qua.
1. Vòng đời đóng góp: ETag 412, bản quyền, phạm vi xem, từ chối kèm nhận xét, duyệt trùng 409, thư viện gỡ/khôi phục, Mod không duyệt được Mod, **Gửi Admin duyệt**, xóa nội dung đã duyệt.
2. Đề có cấu trúc: chưa đủ thì không duyệt được; đủ thì xuất bản thành đề thi.
3. Diễn đàn: lọc XSS, bình luận và trả lời, thích idempotent, **hashtag** và lọc không phân biệt hoa/thường, khóa bình luận, báo cáo (tự báo cáo 400, trùng 409), xử lý báo cáo.
4. Khóa học: soạn, CSV, **phiên âm và từ đồng nghĩa**, **đổi loại bài**, chặn gửi khi thiếu, duyệt và xuất bản, ghi danh, tiến độ, chấm bài tập, lịch ôn Srs, khóa ARCHIVED trả 404.
5. Video: tải lên từng phần, HLS ký sai trả 403.

## 9. Diễn giải đã áp dụng — chủ dự án đã duyệt (vòng 23)

Chủ dự án đồng ý 15/16 ý. Ý 11 được sửa như ghi bên dưới.

1. **Lý do báo cáo**: MD11 và màn 366:6785 liệt kê lý do khác nhau. Hệ thống dùng hợp các mã: SPAM, HARASSMENT, INAPPROPRIATE, MISINFORMATION, WRONG_ANSWER, COPYRIGHT, HARD_TO_UNDERSTAND, OTHER. Mỗi loại đối tượng chỉ hiện các lý do phù hợp.
2. **Tab giữa ở Báo cáo vi phạm**: Figma ghi "Nháp". Hệ thống đổi thành "Đã xử lý", vì báo cáo không có trạng thái nháp.
3. **SCR38 "Gửi Admin duyệt"**: Mod chuyển đề lên Admin. Từ đó chỉ Admin duyệt hoặc từ chối được. Với Admin, nút này là "Xuất bản".
4. **Luồng duyệt**: hộp xác nhận MD-07 chỉ hiện khi chọn "Hiển thị ngay".
5. **"Dữ liệu mẫu"** ở hàng chờ được hiểu là bảng chọn trường hiển thị.
6. **Khóa học ở SCR-14**: không có thẻ thống kê riêng. Màu nhãn "Khóa học" là màu tự chọn vì Figma không có.
7. **Soạn bài đăng (quản trị)**: Figma không có thiết kế, nên làm dạng hộp thoại.
8. **Ô nội dung cho POST và SAMPLE_ANSWER**: thêm ô soạn nội dung vào form đóng góp (SCR29), vì Figma chỉ có tệp đính kèm.
9. **Hashtag**: tách tự động từ nội dung, không có ô nhập riêng.
10. **Nút "Kết bạn"** ở SCR42 tạm vô hiệu cho tới Module 6.
11. **Flashcard** (đã sửa theo vòng 23): **không có "Đã thuộc"**. Thẻ có các trường phiên âm, nghĩa (mặt sau), ví dụ và danh sách từ đồng nghĩa. Trong trình soạn, các ô này luôn hiện, không còn ẩn sau nút "+ Phiên âm, đồng nghĩa". Trên Figma, chip "Đã thuộc 7" ở SCR43 đã được xóa.
12. **MD14**: khóa đã gỡ (ARCHIVED) bị ẩn cả với người đã đăng ký.
13. **SCR35**: thẻ khóa học rộng 450 px, 2 thẻ mỗi hàng.
14. **"Xem trước"** trong SCR40 bị vô hiệu cho tới khi khóa được xuất bản.
15. **Xử lý báo cáo**: WARN_AUTHOR hiện chỉ ghi nhật ký vì chưa có kênh nhắn tin. Báo cáo loại MESSAGE chờ Module 6.
16. **Header người học** ở các khung 1530 px dùng bản 1440 px như mọi màn người học khác.

## 10. Việc chủ dự án cần cung cấp

* Tệp đề thi thật cho ngân hàng đề.
* Khóa API: `ANTHROPIC_API_KEY`, `ASSEMBLYAI_API_KEY`, đặt trong `apps/server/.env` (không gửi qua chat).
* Máy chủ triển khai cần có `ffmpeg` và chạy worker cho các hàng đợi `ai,video,default`:

```bash
php artisan queue:work --queue=ai,video,default
```

## 11. Vòng 23 — kết quả duyệt

| Việc | Thay đổi |
|---|---|
| Bỏ "Đã thuộc" | Backend: bỏ `Srs::MATURE_DAYS` và trạng thái `MASTERED`, `cardState` chỉ trả NEW hoặc LEARNING. Web: bỏ chip ở SCR43. Figma: xóa nút `2011:394` ("Nhãn Đã thuộc 7"). |
| Trường phiên âm, nghĩa, từ đồng nghĩa | Bảng thẻ trong SCR40 có 2 cột: "Từ · Phiên âm" và "Nghĩa · Ví dụ · Từ đồng nghĩa". Ô nào cũng luôn hiện. Ô từ đồng nghĩa giữ nguyên chuỗi người dùng gõ, kể cả dấu `;`, và chỉ tách thành danh sách khi lưu. Bản trước tách ngay khi gõ nên không gõ được dấu `;`; lỗi này đã được sửa. |
| SCR43 | Từ đồng nghĩa hiện dạng danh sách như Figma, không có nhãn đứng trước. |
