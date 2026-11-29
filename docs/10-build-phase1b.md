# 10 · Giai đoạn 1b — hoàn tất Module 7 (vòng 18)

Nhánh code: `feature/system-build` (commit `f503a5c` API, `da950b0` web). Tiếp nối [`09-build-phase1.md`](09-build-phase1.md).

## 1. Quyết định của chủ dự án (vòng 18, ngày 29/11/2026)

| # | Câu hỏi (docs/09 §6) | Quyết định | Đã làm |
|---|---|---|---|
| 1 | Ô CAPTCHA Turnstile không có trên Figma | Giữ, không cần dựng | Giữ nguyên: chỉ hiện khi máy chủ trả 428 |
| 2 | Ô "Tôi đồng ý…" trạng thái chưa tích | Được | Giữ |
| 3 | "Đổi email" ở SCR04 | Làm ô nhập email mới ngay tại SCR04, không dựng Figma | Xem §2.2 |
| 4 | SCR05 "Gửi lại email" khi không có ticket → Đăng nhập | Được | Giữ |
| 5 | Vạch độ mạnh mật khẩu tô màu cam | Được | Giữ |
| 6 | Viền cam khi focus bằng bàn phím | Được | Giữ |
| 7 | SCR10 dùng hộp lỗi của SCR09 | Được | Giữ |
| 8 | Vị trí theo IP ở SCR11 | Thêm nếu được và miễn phí | Code xong, **tắt mặc định** — xem §2.3 |
| 9 | Email, số điện thoại ở footer | Là mẫu, vẫn giữ | Giữ |
| 10 | ST01–ST08 | Duyệt | Xem §2.1 |

## 2. Việc đã làm

### 2.1 Trạng thái ST01–ST08

| Mã | Cài đặt |
|---|---|
| ST01 404 | `app/not-found.tsx` → `StateScreen kind="not-found"`. Đã đăng nhập: header A + nút chatbot. Khách: thanh logo + "← Về trang chủ" của màn xác thực. Nút "Về trang chủ" → `/trang-chu` (đã đăng nhập) hoặc `/` (khách) |
| ST02 500 | `app/error.tsx` (error boundary của Next). "Thử lại" gọi `reset()` |
| ST03 403 | `RequireAuth minRole` hiện khung ST03 trong vùng nội dung khi vai trò không đủ (vd. Moderator mở SCR39) |
| ST04 Đang tải | `(learner)/loading.tsx` và trạng thái chờ của các màn quản trị. Icon xoay (tắt khi `prefers-reduced-motion`) |
| ST05 | Đã dùng từ giai đoạn 1 (banner SCR02 khi phiên bị thay) |
| ST06 SCR33 trống | Làm cùng SCR33 ở giai đoạn 2 |
| ST07 / ST08 | `GlobalToasts`: ST07 hiện khi trình duyệt báo mất mạng, tự ẩn khi có mạng. ST08 gọi `showActionError()` ở thao tác không có hộp lỗi riêng; tự ẩn sau 4 giây |

Khung ST dùng đúng số đo Figma: khung viền đứt `#e1b16e` 1327×430 bo 15, cách header 61px, icon 80, tiêu đề Heading2, mô tả Body1, nút Primary M rộng 244.

### 2.2 Đổi email ngay tại SCR04

- Bấm "Đổi email" thì khối nút "Gửi lại email" và hai link được thay bằng: ô nhập "Email mới" (dùng lại component ô Email 77:452), nút Primary M rộng 543 "Đổi email", và nút "Huỷ" cùng kiểu link "Quay lại".
- Gọi `POST /auth/register/change-email` với `registration_ticket`. API đã có từ giai đoạn 1: đổi email của **chính tài khoản chưa xác thực**, nên không còn tài khoản cũ nằm lại. Email đã có người dùng thì vẫn trả 202 như thường, và gửi thư "email đã được dùng" tới email đó (chống dò email).
- Thành công: cập nhật email đã che trên tiêu đề, bắt đầu đếm ngược 60 giây, hiện hộp "Đã gửi email xác thực".
- Lỗi: email sai định dạng, trùng email hiện tại, hoặc 429 (giới hạn 10 lần/giờ/IP) hiện dưới ô nhập theo kiểu lỗi của ô Email.

### 2.3 Vị trí theo IP (SCR11) — đã code, chưa bật

- `GeoIpService` đọc tệp `.mmdb` **cục bộ** theo định dạng City. Không gửi IP người dùng ra dịch vụ ngoài. Đường dẫn đặt ở biến `GEOIP_DB_PATH`. Để trống thì không hiện vị trí, như hiện tại.
- Vị trí được tra một lần lúc tạo phiên và lưu vào `sessions.location`, ví dụ "Hà Nội, VN". SCR11 đã có sẵn chỗ hiện.
- **Vì sao chưa bật:** hai nguồn miễn phí đều có điều kiện. DB-IP Lite (CC BY 4.0) yêu cầu ghi nguồn "IP Geolocation by DB-IP" kèm link trên trang có dùng kết quả. MaxMind GeoLite2 cần tạo tài khoản lấy license key và cũng yêu cầu ghi nguồn. Dòng ghi nguồn là chữ mới trên giao diện, và tải dữ liệu cần mở host `download.db-ip.com` trong mạng của môi trường. Cần chủ dự án chọn (§5).

### 2.4 Khu quản trị Module 7

| Màn | Node | Route | Ghi chú |
|---|---|---|---|
| Header B + DD10 + DD12 | 2004:775, 2038:656, 2060:441 | `(admin)/layout` | Mục đang chọn: nền `#efe2cf` + vạch cam 1px. Số chờ duyệt và số thông báo ẩn khi bằng 0 (Module 2 / thông báo chưa có). Chữ trên avatar = tên gọi (từ cuối họ tên, tối đa 3 ký tự) khi chưa có ảnh |
| SCR12 Người dùng | 116:375, trống 116:629 | `/quan-tri/nguoi-dung` | Tìm (debounce 300 ms), lọc vai trò, sắp xếp, phân trang 1 2 3 … N, chọn số dòng/trang. "Xuất danh sách" chỉ hiện với Admin (API chỉ cho Admin) |
| SCR13 Chi tiết | 116:1001 | `/quan-tri/nguoi-dung/[id]` | Moderator chỉ chọn được User/Contributor. Không ai đổi được vai trò của mình. "Lưu vai trò" bị khóa khi chưa chọn vai trò khác |
| MD2 | 116:1037 | hộp thoại trên SCR13 | Danh sách quyền và cảnh báo tính theo vai trò đi/đến (§3) |
| SCR39 Bảo mật hệ thống | 2004:774 | `/quan-tri/cai-dat/bao-mat` | Chỉ Admin. 4 chỉ số, form cấu hình (lỗi hiện theo từng ô), bảng IP, 4 sự kiện gần nhất |

**Khung rộng:** frame quản trị trên Figma rộng 1530px (SCR12). Cửa sổ hẹp hơn được thu nhỏ theo chiều ngang (CSS `zoom`), đúng quy tắc D3, để header B không tràn.

**API bổ sung:**

| API | Dùng cho |
|---|---|
| `GET /admin/security/summary` (A) | 4 chỉ số SCR39 |
| `GET /admin/security/ip-signups` | Mặc định cửa sổ 24 giờ, từ 2 tài khoản. Thêm `ip_masked`, `status` (`BLOCKED` / `CAPTCHA` / `WATCH`), `block_id` |
| `GET /admin/security/events` | Kèm `user {full_name, email}`. IP đã che |
| `PUT /admin/settings/security` | Thêm `session_idle_days` (1–90, mặc định 30) |
| `GET /admin/users?q=` | Admin tìm được theo IP lúc đăng ký. SCR39 "Xem tài khoản" mở SCR12 với IP điền sẵn vào ô tìm. Moderator không tìm được theo IP |
| `GET /admin/users/{id}` | Thêm `contributions_count` (tạm là 0 đến khi có Module 2) |

**Thay đổi bảo mật:**

- **Dùng lại refresh token → thu hồi toàn bộ phiên** của tài khoản. Trước đây chỉ thu hồi phiên chứa token đó. Đổi để khớp chữ trên SCR39 ("đã thu hồi toàn bộ phiên"); đây cũng là cách chặt hơn.
- **Thời gian hết hạn khi không hoạt động** đọc từ cấu hình (`session_idle_days`) ở mọi chỗ kiểm phiên: bộ đệm Redis, refresh, danh sách phiên, giới hạn thiết bị.
- Sự kiện bảo mật lưu thêm chi tiết để hiện đúng mẫu chữ SCR39: thiết bị cũ/mới, số phút khóa, số tài khoản và khoảng thời gian khi tự chặn IP.

Kiểm thử: **21/21** e2e đạt (thêm 3 bài: thu hồi toàn bộ phiên, SCR39, tìm theo IP).

## 3. Diễn giải đang dùng (chờ xác nhận)

| # | Chỗ | Đang làm |
|---|---|---|
| I1 | Quyền từng vai trò (SCR13 và MD2) | User: "Học, thi thử, kết bạn, nhắn tin". Contributor: thêm "Đóng góp nội dung…" (chữ của SCR13). Moderator: thêm "Duyệt / từ chối nội dung" (chữ của MD2). **Admin: tạm bằng Moderator** vì Figma chưa ghi quyền riêng |
| I2 | MD2 khi **hạ** vai trò | Tiêu đề khối đổi thành "Quyền bị gỡ:" và liệt kê quyền mất đi. Khối cảnh báo chỉ hiện khi vai trò đích là Moderator hoặc Admin |
| I3 | Màu nhãn vai trò SCR12 | Figma có hai màu cho User (xanh lá, xám). Đang dùng: User xám, Contributor vàng, Moderator xanh lá, Admin đỏ |
| I4 | "8 dòng/trang" nhưng mẫu hiện 10 dòng | Mặc định 8 cho khớp nhãn. Có thể chọn 8, 10, 20, 50 |
| I5 | Nhãn sắp xếp ngoài "Mới tạo trước" | "Cũ tạo trước", "Tên A → Z", "Tên Z → A" |
| I6 | SCR13 không có header trong frame | Dùng header B như các màn quản trị khác |
| I7 | "Chặn IP" ở bảng SCR39 | Chặn 24 giờ (giống chặn tự động), lý do ghi tự động |
| I8 | "Xem nhật ký", "Xem tất cả sự kiện →" | Trỏ tới `/quan-tri/bao-cao/nhat-ky` (SCR28 tab Nhật ký, Module 5). Hiện đang ra ST01 |
| I9 | `/quan-tri` và "Tổng quan" | Chưa có màn Tổng quan quản trị. `/quan-tri` tạm chuyển sang SCR12 |
| I10 | ST07/ST08 vị trí | Figma chỉ có khối toast. Đặt cố định giữa đáy màn hình, cách đáy 43px |
| I11 | Nút chatbot trên màn quản trị | SCR12-trống có, SCR12 mặc định và SCR39 không có. Đang **không** hiện ở khu quản trị |

## 4. Chưa làm (không đổi so với kế hoạch)

- Nút **"Dữ liệu mẫu"** (SCR12) và **"+ Chặn IP thủ công"** (SCR39) đã hiện đúng Figma nhưng **chưa có hành vi**, chờ §5.
- DD13 Tìm kiếm quản trị: cần `GET /admin/search`, làm cùng Module 2.
- MD06 đổi ảnh đại diện: làm cùng luồng tải tệp ở giai đoạn 2.
- SCR44, Dashboard tiến độ, EM01/EM02 dạng HTML: như docs/09 §5.

## 5. Câu hỏi cho chủ dự án (vòng 18)

1. **"Dữ liệu mẫu"** (SCR12): bấm vào thì làm gì?
2. **"+ Chặn IP thủ công"** (SCR39): Figma chưa có hộp nhập. Dựng hộp trên Figma (IP hoặc dải IP, lý do, thời hạn), hay để tôi dựng nháp?
3. **Quyền riêng của Admin** để hiện ở SCR13/MD2, ví dụ "Phân quyền, cấu hình bảo mật, khóa tài khoản"?
4. **MD2 khi hạ vai trò**: dùng "Quyền bị gỡ:" như I2 được không?
5. **Vị trí theo IP**: (a) DB-IP Lite, thêm một dòng ghi nguồn nhỏ (ví dụ cuối SCR11) và mở host `download.db-ip.com`; (b) MaxMind GeoLite2, cần tài khoản và license key, cũng phải ghi nguồn; (c) bỏ, chỉ hiện IP đã che.
6. Xác nhận các diễn giải I1–I11 ở §3.

## 6. Vòng 19 (29/11/2026) — trả lời của chủ dự án và việc đã làm

Commit code: `3b0d070` trên `feature/system-build`. Kiểm thử 21/21 đạt.

| # | Quyết định | Đã làm |
|---|---|---|
| 1 | "Dữ liệu mẫu": "bấm vào để xem, hiện chỉnh sửa,…" | **Chưa làm**, còn hỏi lại (§7) |
| 2 | "+ Chặn IP thủ công": dựng hộp nhập thẳng trong code, đồng bộ thiết kế sẵn có | Hộp theo khung MD2: ô "Địa chỉ IP hoặc dải IP" (IPv4, IPv6, CIDR), ô "Lý do", chọn "Thời hạn" (1 giờ, 24 giờ mặc định, 7 ngày, 30 ngày, vĩnh viễn), khối cảnh báo, nút "Hủy" / "Chặn IP". Lỗi hiện dưới từng ô |
| 3 | Admin cao hơn Moderator: gỡ được Moderator, cộng các quyền còn lại | SCR13/MD2: Admin có thêm "Đổi mọi vai trò, kể cả gỡ quyền Moderator" và "Khóa tài khoản, chặn IP, cấu hình bảo mật". API đã đúng như vậy từ trước |
| 4 | MD2 khi hạ vai trò dùng "Quyền bị gỡ:" | Giữ |
| 5 | Vị trí theo IP: chọn (a) DB-IP Lite | Xem dưới |
| 6 | Màu nhãn ổn; mặc định 10 dòng/trang; "Chặn IP" 24 giờ được; không hiện chatbot ở khu quản trị | Đổi mặc định SCR12 thành 10 dòng. Phần còn lại giữ |

**DB-IP Lite:**

- Môi trường IELTS4U đã mở thêm host `download.db-ip.com`.
- `pnpm --filter @ielts4u/api geoip:update` (`apps/api/scripts/geoip-update.sh`) tải bản tháng hiện tại, nếu chưa có thì lấy tháng trước, vào `apps/api/data/dbip-city-lite.mmdb`. Tệp khoảng 127 MB, không commit (`data/` nằm trong `.gitignore`). Cần chạy lại hằng tháng.
- Bật bằng `GEOIP_DB_PATH=./data/dbip-city-lite.mmdb`. Toàn bộ tệp được nạp vào RAM của tiến trình API (khoảng 130 MB).
- Tên tiếng Anh của các thành phố lớn được đổi sang tiếng Việt: Hanoi → Hà Nội, Ho Chi Minh City → TP. Hồ Chí Minh, Da Nang → Đà Nẵng, v.v. Nhiều phường/quận trong dữ liệu vốn đã là tiếng Việt.
- SCR11 hiện dòng ghi nguồn "IP Geolocation by DB-IP" (link `db-ip.com`) dưới danh sách thiết bị, cỡ chữ 12 màu `#857b7b`, **chỉ khi** có ít nhất một thiết bị có vị trí.
- Đã thử: `113.161.0.1` → "Hà Nội, VN", `8.8.8.8` → "Mountain View, US", IP nội bộ → không hiện.

**Bảo vệ thêm khi chặn IP thủ công (API):** từ chối dải rộng hơn `/16` (IPv4) hoặc `/32` (IPv6), và từ chối dải chứa chính IP của Admin đang thao tác. Mục đích là tránh tự khóa khu quản trị hoặc chặn cả một nhà mạng.

## 7. Câu hỏi còn lại (vòng 19)

1. **"Dữ liệu mẫu" (SCR12)**: câu trả lời "bấm vào để xem, hiện chỉnh sửa" có thể hiểu theo nhiều cách. Cần chọn:
   - (a) Bật/tắt **hiện dữ liệu mẫu (giả)** trong bảng để xem trước giao diện, không đụng dữ liệu thật;
   - (b) Mở bảng **tùy chọn hiển thị**: chọn cột muốn xem, sửa cách hiện;
   - (c) Mở chế độ **xem và sửa nhanh** thông tin người dùng ngay trên bảng (vai trò, khóa/mở khóa…);
   - (d) Khác (mô tả giúp).
2. **IP chặn thủ công không nằm trong bảng.** Bảng SCR39 chỉ liệt kê IP tạo nhiều tài khoản. Một IP chặn bằng tay mà không tạo tài khoản nào sẽ không hiện ở đâu, nên không "Bỏ chặn" được từ giao diện (chỉ được tính vào chỉ số "IP bị chặn"). Đề xuất: bấm thẻ chỉ số **"IP bị chặn"** mở danh sách IP đang bị chặn, mỗi dòng có "Bỏ chặn". Đồng ý không?

## 8. Vòng 20 (29/11/2026)

| # | Quyết định | Đã làm |
|---|---|---|
| 1 | "Dữ liệu mẫu" chỉ để trình bày, kết hợp (b) và (c) | Bấm nút mở thẻ (cùng kiểu DD10/DD12, canh phải dưới nút) gồm 2 phần. **HIỂN THỊ CỘT**: bật/tắt Email, Vai trò, Ngày tạo, Hoạt động gần nhất; lựa chọn được nhớ trong trình duyệt (`localStorage`). **CHỈNH SỬA** → "Sửa nhanh trên bảng": nhãn vai trò thành ô chọn (chỉ các vai trò người thao tác được phép đặt, như SCR13), đổi xong mở MD2 để xác nhận; với Admin, cột cuối có thêm nút "Khóa" / "Mở khóa" (hộp khóa có ô lý do, cảnh báo thu hồi mọi phiên) |
| 2 | Danh sách IP bị chặn từ thẻ "IP bị chặn" | Thẻ chỉ số "IP bị chặn" bấm được, mở hộp "IP ĐANG BỊ CHẶN" (khung MD2): IP/dải, lý do, hạn chặn hoặc "vĩnh viễn", nút "Bỏ chặn". Bỏ chặn xong, chỉ số và bảng cập nhật ngay |

Các hộp thoại biểu mẫu quản trị (Chặn IP thủ công, Khóa tài khoản, IP đang bị chặn) dùng chung `components/admin/AdminForm.module.css`. MD2 chuyển sang `components/admin/RoleConfirm.tsx` để SCR12 và SCR13 cùng dùng.

Commit: nhánh `feature/system-build`. Module 7 hoàn tất; bước tiếp theo là giai đoạn 2 (Module 1 + A-IELTS).
