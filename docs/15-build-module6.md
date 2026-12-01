# 15 · Giai đoạn 5 — Module 6: Bạn bè, nhắn tin, thông báo, realtime

Nhánh code: `feature/system-build`, PR [DuongThai2712/IELTS4U#1](https://github.com/DuongThai2712/IELTS4U/pull/1). Tài liệu này tiếp nối [`14-build-module5.md`](14-build-module5.md).

> Trạng thái: **hoàn thành, chủ dự án đã duyệt (vòng 26)**. Commit backend `517fdc4`, web `62a7c18`.

## 1. Quyết định của chủ dự án (vòng 25, đồng ý cả 12 đề xuất)

Màn Figma liên quan:
- Bạn bè: SCR-16 Danh sách bạn (`116:728`) và bản trống (`116:953`); SCR-17 Tìm bạn (`116:826`) và bản chưa tìm (`116:904`); SCR-18 Lời mời kết bạn, Đã nhận (`132:294`, `132:362`) và Đã gửi (`2024:672`).
- Hộp thoại xác nhận: MD-04 Hủy kết bạn (`132:286`), MD-08 Thu hồi lời mời (`132:430`).
- Nhắn tin: SCR-19 Hộp thư (`132:446`) và bản rỗng (`132:520`); SCR-20 Khung chat, đủ trạng thái (`140:561`) và chỉ đọc (`140:671`).
- Thông báo: màn NT-01…NT-06 (`118:1085`).

| # | Vấn đề | Quyết định |
|---|---|---|
| 1 | Realtime (đặc tả: WebSocket) trong khi backend phải là PHP | **Laravel Reverb** (máy chủ WebSocket chính chủ của Laravel, viết bằng PHP). Khi chạy cần thêm tiến trình `php artisan reverb:start`. Web dùng `laravel-echo` + `pusher-js` (thư viện frontend). Mất kết nối thì web tự hỏi máy chủ mỗi 5 giây. |
| 2 | Mã hóa nội dung tin nhắn khi lưu | Làm. Hệ quả: ô tìm kiếm ở Hộp thoại chỉ tìm theo tên hoặc email người kia, không tìm theo nội dung tin. |
| 3 | Ai được nhắn tin (giả định A08) | **Chỉ bạn bè.** Hủy kết bạn thì hội thoại chuyển **chỉ đọc** (SCR-20 Chỉ-đọc). |
| 4 | "Xem hồ sơ" chưa có màn | Hộp thoại theo khung MD sẵn có: ảnh, tên, giới thiệu, band mục tiêu, streak, nút hành động theo quan hệ. **Không** hiện email. |
| 5 | "Báo cáo" trong menu "⋯" | Mở MD11 sẵn có, đối tượng là người dùng (USER). |
| 6 | Nút "Khác" và "Phản hồi lời mời" ở SCR-17 | "Khác" mở cùng menu với "⋯" của SCR-16 (Xem hồ sơ / Báo cáo / Hủy kết bạn). "Phản hồi lời mời" chuyển sang tab Lời mời → Đã nhận. |
| 7 | Online/Offline, streak | Online = đang kết nối realtime hoặc có hoạt động trong 2 phút gần nhất. **Chỉ bạn bè** thấy trạng thái này. Streak = số ngày liên tiếp (giờ VN) có nộp bài, hoàn thành bài học hoặc ôn flashcard. |
| 8 | Nút "+", 📎, 😊 ở ô soạn tin | 😊 mở bảng emoji. 📎 gửi tệp đính kèm (JPG/PNG/PDF, tối đa 10 MB, dùng cơ chế tải tệp sẵn có). "+" mở menu Gửi ảnh / Gửi tệp. |
| 9 | Thao tác trên từng tin nhắn | Di chuột lên tin hiện "⋯". Tin của mình: **Thu hồi**, sau đó hiện "Tin nhắn đã bị thu hồi". Tin của người kia: **Báo cáo** (loại MESSAGE còn chờ từ Module 2). "Gửi lại / Xóa" cho tin gửi lỗi làm đúng Figma. |
| 10 | Nút "⋯" trên đầu khung chat | Cùng menu Xem hồ sơ / Báo cáo / Hủy kết bạn. |
| 11 | Nhãn "NT-01…NT-06" trên màn Thông báo | **Ẩn** khi chạy thật (là mã chú thích của người thiết kế), giữ chấm cam báo chưa đọc. Bấm thông báo thì đánh dấu đã đọc và mở đúng màn liên quan. Chuông và biểu tượng tin nhắn trên header hiện số chưa đọc. |
| 12 | Loại thông báo bổ sung | Làm cả bốn loại, dùng kiểu thẻ của NT-04/05/06: bài đã chấm xong; có người trả lời bài đăng; cảnh báo nội dung (nối với "Cảnh báo người đăng" ở Báo cáo vi phạm — trước đây chỉ ghi nhật ký); nhắc học trong ứng dụng vào giờ đã đặt ở Mục tiêu học tập, chỉ khi hôm đó chưa học. |

## 2. Mô hình dữ liệu

Migration `database/migrations/2026_12_03_000001_module6_social.php`.

| Bảng | Cột chính | Ghi chú |
|---|---|---|
| `friendships` | `user_a`, `user_b`, `created_at` | Mỗi cặp bạn lưu **một dòng** với `user_a < user_b` (theo id), khóa chính ghép. Nhờ vậy không bao giờ có hai dòng cho cùng một cặp. `SocialService::pair()` sắp xếp cặp trước mọi truy vấn. |
| `friend_requests` | `id`, `from_id`, `to_id`, `status` (PENDING / ACCEPTED / DECLINED / CANCELLED), `created_at`, `responded_at` | Giữ lịch sử, không xóa. Một chiều chỉ có tối đa một lời mời PENDING (kiểm tra trong `send()`). |
| `conversations` | `id`, `user_a`, `user_b` (unique), `last_message_id`, `last_message_at` | Hội thoại 1-1. Mỗi cặp có đúng một hội thoại; mở lại sau khi kết bạn lại vẫn là hội thoại cũ. |
| `conversation_members` | `conversation_id`, `user_id`, `last_read_id`, `last_read_at` | Mốc "đã đọc" của từng người, dùng tính số chưa đọc và trạng thái "Đã xem". |
| `messages` | `id` (ULID, tăng theo thời gian), `conversation_id`, `sender_id`, `client_message_id`, `body_enc`, `attachment_upload_id`, `deleted_at`, `created_at` | `body_enc` là nội dung **mã hóa** bằng `Crypt` của Laravel (AES-256-CBC + MAC, khóa `APP_KEY`). `(sender_id, client_message_id)` unique để gửi lặp không tạo tin trùng. Thu hồi = đặt `deleted_at` và xóa nội dung, đính kèm. |
| `notifications` | `id`, `user_id`, `type`, `actor_id`, `group_key`, `data` (JSON), `read_at`, `created_at` | `data` chứa `text`, `link`, … Với MESSAGE_RECEIVED, phần trích tin được lưu mã hóa (`text_enc`). |
| `learning_days` | `user_id`, `day` | Một dòng cho mỗi ngày (giờ VN) người học có học. Là nguồn tính streak. |
| `learning_goals.reminded_on` | cột mới | Ngày cuối cùng đã gửi nhắc học, để mỗi ngày chỉ nhắc một lần. |

Vì sao ULID cho tin nhắn: id tự tăng theo thời gian nên phân trang "cũ hơn / mới hơn" chỉ cần so sánh id (`before` / `after`), không lo trùng mốc thời gian.

## 3. API (tất cả dưới `/api/v1`, cần đăng nhập trừ khi ghi khác)

### 3.1 Bạn bè — `FriendsController`

| Phương thức | Đường dẫn | Mô tả |
|---|---|---|
| GET | `friends` | Danh sách bạn, ai online xếp trước. `meta.friends`, `meta.requests` (số lời mời chờ, cho tab). Mỗi thẻ có `is_online`, `streak`. |
| DELETE | `friends/{userId}` | Hủy kết bạn. Đẩy `friend.removed` cho người kia; hội thoại chuyển chỉ đọc. |
| GET | `users/search?q=` | Tìm bạn. `q` ≥ 2 ký tự. Tìm theo **tên** (chứa), **mã người dùng**, hoặc **email phải khớp đúng toàn bộ** — chống dò danh sách email. Giới hạn 30 lần/phút, tối đa 20 kết quả. Kết quả có `relation` (NONE / REQUEST_SENT / REQUEST_RECEIVED / FRIENDS) và `request_id`. Không trả email. |
| GET | `users/{id}/profile` | Dữ liệu hộp thoại Xem hồ sơ: tên, ảnh, giới thiệu, band mục tiêu, streak, quan hệ. Trạng thái online chỉ trả khi là bạn. Không có email. |
| GET | `friend-requests?direction=received\|sent` | Lời mời theo chiều; `meta.counts` cho hai tab con. |
| POST | `friend-requests` `{to_user_id}` | Gửi lời mời. Nếu người kia đã gửi lời mời cho mình thì **tự chấp nhận** (trả `relation: FRIENDS`). Đã là bạn hoặc đã gửi rồi → 409 kèm thông báo. Giới hạn 50 lời mời/ngày. Tạo thông báo NT-01 (`group_key = fr:{id}`). |
| POST | `friend-requests/{id}/accept` | Chỉ người nhận. Tạo quan hệ bạn, thông báo NT-02 cho người gửi, đẩy `friend.added` cho cả hai. |
| POST | `friend-requests/{id}/decline` | Chỉ người nhận. **Không** báo cho người gửi (tránh gây khó chịu, giống các mạng xã hội phổ biến). |
| DELETE | `friend-requests/{id}` | Người gửi thu hồi (MD-08). Xóa luôn thông báo NT-01 bên người nhận. |

### 3.2 Nhắn tin — `MessagesController`

| Phương thức | Đường dẫn | Mô tả |
|---|---|---|
| GET | `conversations?q=` | Hộp thoại. `q` tìm theo tên/email người kia (nội dung tin đã mã hóa nên không tìm được — quyết định 2). Mỗi dòng: người kia, câu xem trước ("Bạn: …", "Tin nhắn đã bị thu hồi", "[Ảnh]", "[Tệp]"), thời gian, `unread_count`, `read_only`. |
| POST | `conversations` `{user_id}` | Mở (hoặc tạo) hội thoại. Không phải bạn → 403 `NOT_FRIENDS`. |
| GET | `conversations/{id}` | Đầu khung chat: người kia, `read_only`, `is_online`, `other_last_read_id` (để hiện "Đã xem"). Chỉ thành viên mới xem được. |
| GET | `conversations/{id}/messages?before=&after=&limit=` | Tin nhắn, mới nhất trước. `before` để tải tin cũ hơn, `after` để polling. |
| POST | `conversations/{id}/messages` `{client_message_id, body?, attachment_upload_id?}` | Gửi tin. Tối đa 2000 ký tự; 20 tin/10 giây. Gửi lại cùng `client_message_id` trả về tin cũ (idempotent). Đính kèm phải là upload mục đích `MESSAGE_FILE` của chính người gửi. Hội thoại chỉ đọc → 403 `CONVERSATION_READ_ONLY`. Đẩy `message.new` cho cả hai phía; tạo thông báo MESSAGE_RECEIVED gộp theo `conv:{id}`. |
| POST | `conversations/{id}/read` | Đánh dấu đã đọc tới tin mới nhất; đẩy `message.read` cho người kia; đánh dấu đã đọc các thông báo tin nhắn của hội thoại. |
| DELETE | `messages/{id}` | Thu hồi tin của chính mình. Đẩy `message.deleted`. |
| GET | `me/badges` | `{messages, notifications}` — số chưa đọc cho header. |

### 3.3 Thông báo — `NotificationsController`

| Phương thức | Đường dẫn | Mô tả |
|---|---|---|
| GET | `notifications?limit=&cursor=&unread_only=` | Phân trang theo con trỏ `created_at\|id`. `meta.unread_count`, `meta.next_cursor`. |
| POST | `notifications/{id}/read` | Đánh dấu một thông báo. |
| POST | `notifications/read-all` | Đánh dấu tất cả. |

### 3.4 Realtime — `RealtimeController`

| Phương thức | Đường dẫn | Mô tả |
|---|---|---|
| GET | `realtime/config` (công khai) | Khóa ứng dụng và địa chỉ Reverb cho web (`REVERB_CLIENT_HOST/PORT/SCHEME`, nếu không đặt thì dùng `REVERB_HOST/PORT/SCHEME`). Không trả secret. |
| POST | `broadcasting/auth` | Ký quyền vào kênh riêng. **Chỉ** cho phép `private-user.{id của chính mình}`; kênh khác → 403. Chữ ký = `key:HMAC_SHA256(socket_id:channel, secret)` theo giao thức Pusher. |
| POST | `realtime/ping` | Web gọi mỗi 60 giây để giữ trạng thái online khi đang mở trang. |

## 4. Kiến trúc realtime

```
Trình duyệt ── WebSocket ──► Reverb (php artisan reverb:start, cổng 8080)
     ▲                              ▲
     │ HTTP /api/v1/…               │ broadcast (HTTP nội bộ, ký bằng secret)
     └──────────── Laravel API ─────┘
```

- **Một kênh riêng cho mỗi người**: `private-user.{id}`. Mọi sự kiện gửi tới người đó đi qua kênh này; không có kênh theo hội thoại, nên không cần kiểm tra quyền phức tạp và không lộ hội thoại của người khác.
- **Sự kiện** (`App\Events\UserEvent`, `ShouldBroadcastNow` — gửi ngay, không qua hàng đợi): `message.new`, `message.read`, `message.deleted`, `presence.changed`, `notification.new`, `friend.added`, `friend.removed`.
- **An toàn khi Reverb tắt**: `Realtime::push()` bọc broadcast trong try/catch. Reverb không chạy thì API vẫn thành công; web phát hiện mất kết nối và **polling mỗi 5 giây** (quyết định 1): Hộp thoại, khung chat (`after=` tin cuối), Thông báo và badge header tự tải lại.
- **Web**: `src/lib/realtime.tsx` — `RealtimeProvider` bọc toàn bộ giao diện người học, tạo `Echo` (broadcaster `reverb`) với authorizer tự viết gọi `/broadcasting/auth` bằng JWT hiện tại. Màn nào cần thì dùng `useRealtimeEvent(type, fn)`. Context giữ `badges` và `refreshBadges()`.
- **Online**: `SessionCacheService::touch` (chạy ở mỗi request có đăng nhập) cập nhật mốc hoạt động; khi chuyển từ offline sang online thì đẩy `presence.changed` cho bạn bè. Offline được nhận ra khi mốc hoạt động quá 120 giây — danh sách bạn tự làm mới mỗi 60 giây (không đẩy sự kiện "offline" vì không có thời điểm rõ ràng để đẩy).
- **Cấu hình**: `.env.example` có khối `REVERB_*`. `BROADCAST_CONNECTION=reverb` khi chạy thật, `null` khi chạy test.

Chạy cục bộ thêm một tiến trình:

```bash
php artisan reverb:start
```

## 5. Thông báo

`NotificationService::notify($userId, $type, $text, $link, $actorId, $groupKey, $extra)` lưu và đẩy `notification.new`. Nếu có `group_key` và đã có thông báo **chưa đọc** cùng khóa thì cập nhật dòng đó thay vì tạo thêm (ví dụ 10 tin nhắn liên tiếp chỉ là một thông báo).

| Loại | Khi nào | Nội dung / liên kết | Nơi phát |
|---|---|---|---|
| FRIEND_REQUEST_RECEIVED (NT-01) | Có lời mời kết bạn | "X đã gửi lời mời kết bạn" → `/ban-be/loi-moi/` | `FriendsController::send` |
| FRIEND_REQUEST_ACCEPTED (NT-02) | Lời mời được chấp nhận | "X đã chấp nhận lời mời kết bạn" → `/ban-be/` | `FriendsController::accept` |
| MESSAGE_RECEIVED (NT-03) | Có tin nhắn mới | "X: trích tin" (mã hóa khi lưu) → khung chat | `MessagesController::send` |
| CONTENT_APPROVED (NT-04) | Nội dung đóng góp được duyệt | → trang nội dung | `ContentService::event` |
| CONTENT_REJECTED (NT-05) | Bị từ chối | Ghi chú của người duyệt, nếu không có thì nhãn lý do → trang quản lý đóng góp | `ContentService::event` |
| ROLE_CHANGED (NT-06) | Admin đổi vai trò | "Vai trò của bạn đã thay đổi thành …" | `AdminUsersController::role` |
| ATTEMPT_GRADED | Bài thi có phần AI chấm xong | → trang kết quả | `AttemptsService::finalize` |
| POST_REPLY | Có bình luận vào bài đăng / trả lời bình luận của mình | → bài đăng | `PostsController::comment` |
| CONTENT_WARNING | Moderator chọn "Cảnh báo người đăng" khi xử lý báo cáo | Lý do vi phạm | `ReportsController` |
| STUDY_REMINDER | Đến giờ nhắc học, hôm đó chưa học | → Trang chủ | `StudyReminder` (lịch mỗi phút) |

Không tự báo cho chính mình (ví dụ tự bình luận bài của mình).

**Nhắc học** (`app/Services/Social/StudyReminder.php`, lên lịch mỗi phút trong `routes/console.php`): với mỗi mục tiêu có giờ nhắc, đổi giờ hiện tại sang múi giờ của người học; nếu đang trong 30 phút sau giờ nhắc, hôm nay chưa nhắc (`reminded_on`) và chưa có `learning_days` hôm nay thì gửi. Cửa sổ 30 phút để không lỡ nhắc khi bộ lập lịch trễ hoặc khởi động lại.

**Streak**: `SocialService::learned($uid)` ghi `learning_days` (giờ VN) khi nộp bài thi, hoàn thành bài học, ôn flashcard. `streaks($ids)` đếm số ngày liên tiếp lùi từ hôm nay; nếu hôm nay chưa học thì đếm từ hôm qua (streak chưa bị mất cho tới hết ngày).

## 6. Báo cáo tin nhắn (nối Module 2)

Loại đối tượng MESSAGE trong `ReportsController` (trước đây còn chờ):
- Chỉ thành viên hội thoại được báo cáo, và không được báo cáo tin của chính mình (`messageTarget()`).
- Moderator xem được nội dung tin đã giải mã trong màn xử lý báo cáo — chỉ tin bị báo cáo, không phải cả hội thoại.
- "Gỡ nội dung" với tin nhắn = **thu hồi** tin đó (người kia thấy "Tin nhắn đã bị thu hồi").
- "Cảnh báo người đăng" (mọi loại nội dung) giờ gửi thông báo CONTENT_WARNING thay vì chỉ ghi nhật ký.

## 7. Giao diện web

| Màn | Đường dẫn | Tệp | Ghi chú |
|---|---|---|---|
| SCR-16 Bạn bè | `/ban-be/` | `app/(learner)/ban-be/page.tsx` | Thẻ 1334×120; dòng phụ "Streak N ngày · Online/Offline" (online chỉ hiện với bạn bè); nút "Nhắn tin" và "⋯" (Xem hồ sơ / Báo cáo / Hủy kết bạn → MD-04). Trạng thái rỗng theo `116:953`. |
| SCR-17 Tìm bạn | `/ban-be/tim/` | `ban-be/tim/page.tsx` | Trạng thái chưa tìm (`116:904`), không thấy, có kết quả. Nút theo quan hệ: Kết bạn / Đã gửi + Thu hồi (MD-08) / Phản hồi lời mời / Nhắn tin + Khác. |
| SCR-18 Lời mời | `/ban-be/loi-moi/` | `ban-be/loi-moi/page.tsx` | Hai tab con Đã nhận / Đã gửi; Chấp nhận, Từ chối, Thu hồi. |
| SCR-19 Hộp thoại | `/tin-nhan/` | `tin-nhan/page.tsx` | Tìm theo tên/email; chấm chưa đọc; bản rỗng (`132:520`). |
| SCR-20 Khung chat | `/tin-nhan/{id}/` | `tin-nhan/[id]/View.tsx` | Cột trái là danh sách hội thoại; khung phải 1051×929. Nhóm theo ngày, "Đang gửi…", "Gửi lỗi · Gửi lại / Xóa", "Đã xem"; emoji; "+" (Gửi ảnh / Gửi tệp) và 📎; menu ⋯ trên từng tin; tải tin cũ hơn; nút xuống tin mới nhất; bản chỉ đọc (`140:671`). Trang tĩnh dùng id `_` + `WebAppController` ánh xạ `tin-nhan/{id}`. |
| Thông báo | `/thong-bao/` | `thong-bao/page.tsx` | Biểu tượng theo loại (dấu tích / cảnh báo / khiên) hoặc ảnh người gây ra; chấm cam chưa đọc; "Đánh dấu tất cả là đã đọc"; "Xem thêm". |
| Xem hồ sơ | hộp thoại | `components/m6/Social.tsx` (`ProfileDialog`) | Dùng ở SCR-16/17, khung chat và nút "Kết bạn" ở bài đăng diễn đàn. |
| Header | — | `components/learner/LearnerHeader.tsx` | Số chưa đọc trên biểu tượng tin nhắn và chuông, lấy từ `RealtimeProvider`. |

Thành phần dùng chung trong `components/m6/Social.tsx`: `Avatar` (vòng tròn màu theo id, chấm online), `FriendsShell` (tiêu đề + 3 tab + ô tìm), `ConfirmDialog` (khung MD-04/08 789×457), `FriendMenu`, `useToast`, `ago()` ("2 giờ trước"). Kiểu dữ liệu và hàm giờ của chat trong `components/m6/chat.ts`. Ảnh Figma trong `public/figma/m6/`.

## 8. Bảo mật

- Nội dung tin nhắn và trích tin trong thông báo được mã hóa khi lưu (quyết định 2).
- Mọi truy cập hội thoại, tin nhắn, thu hồi đều kiểm tra người gọi là thành viên; sai → 404 (không tiết lộ hội thoại tồn tại).
- Kênh realtime chỉ ký cho kênh của chính mình.
- Giới hạn tần suất: tìm bạn 30/phút, lời mời 50/ngày, tin nhắn 20/10 giây.
- Tìm theo email phải khớp toàn bộ; API công khai về người khác không bao giờ trả email.
- Đính kèm: chỉ JPG/PNG/PDF ≤ 10 MB, kiểm tra loại theo nội dung tệp (cơ chế upload sẵn có), chỉ dùng được upload của chính mình.
- Trạng thái online và streak chỉ bạn bè xem được.

## 9. Kiểm thử

`tests/Feature/Module6Test.php` (3 bài, nhiều bước):
1. **Bạn bè**: tìm (email phải khớp đủ), gửi lời mời → NT-01, gửi trùng → 409, tự mời → 400, lời mời chéo tự chấp nhận, chấp nhận → NT-02, từ chối, thu hồi, hồ sơ không có email, hủy kết bạn.
2. **Nhắn tin**: không phải bạn → 403; gửi, gửi lặp cùng `client_message_id` không tạo tin mới; nội dung trong DB đã mã hóa; số chưa đọc, badge, đánh dấu đọc và "đã xem"; báo cáo tin của người kia (được), tin của mình (400), người ngoài hội thoại (404); thu hồi chỉ người gửi; hủy kết bạn → chỉ đọc (403 khi gửi) nhưng vẫn xem được lịch sử.
3. **Thông báo**: NT-04/NT-05 khi duyệt/từ chối, NT-06 khi đổi vai trò, POST_REPLY, CONTENT_WARNING qua "Cảnh báo người đăng"; đánh dấu tất cả đã đọc; `StudyReminder` gửi đúng giờ, không gửi lần hai trong ngày, không gửi nếu đã học; ký kênh realtime chỉ cho kênh của mình (kênh người khác → 403).

Toàn bộ bộ test: **45 bài, 946 khẳng định, đều đạt**. Web: `tsc` không lỗi, `eslint` không lỗi, build tĩnh thành công. Đã chụp kiểm tra SCR-16 (kèm menu ⋯), SCR-17 (có kết quả), SCR-18, SCR-19, SCR-20 (gửi tin có emoji) và màn Thông báo.

## 10. Diễn giải khi Figma không nói rõ (chủ dự án đã đồng ý toàn bộ — vòng 26)

1. MD-08 có hai nút "Gửi lại" và "Thu hồi": "Gửi lại" được hiểu là **giữ lời mời** (đóng hộp thoại, không làm gì).
2. Kiểu thẻ "đang chọn" (cao 110, nền #fff8ec, viền cam) ở màn Thông báo được dùng khi **rê chuột / focus**; thông báo chưa đọc thể hiện bằng chấm cam và chữ đậm hơn.
3. Trên màn chat, nút chatbot chuyển sang **góc dưới bên trái** (đúng vị trí trong Figma 140:561) để không che nút Gửi.
4. Chỉ đẩy sự kiện khi bạn bè chuyển offline → online; chuyển sang offline được nhận ra nhờ danh sách tự làm mới mỗi 60 giây.
5. Gỡ một tin nhắn bị báo cáo = thu hồi tin đó.
6. Nhắc học gửi trong vòng 30 phút sau giờ đã đặt.
7. Thêm mục đích upload mới `MESSAGE_FILE` (10 MB, ảnh + PDF).
8. Màu tab khác nhau giữa SCR-16 và SCR-17/18 được giữ nguyên như Figma.
9. Từ chối lời mời không báo cho người gửi.
