import { GuestInfoPage } from '@/components/guest/GuestInfoPage';

/** SCR49 Hỗ trợ & liên hệ (2056:533). */
export default function SupportPage() {
  return (
    <GuestInfoPage
      current="support"
      title="Hỗ trợ & liên hệ"
      intro="Bạn cần giúp đỡ? Xem các câu hỏi thường gặp hoặc liên hệ trực tiếp với chúng tôi."
      sections={[
        [
          'Liên hệ',
          <div key="1">
            <p>Email: hotro@ielts4u.vn</p>
            <p>SĐT: +84 123 456 789</p>
            <p>Thời gian hỗ trợ: 8:00 – 21:00, thứ Hai đến thứ Bảy.</p>
          </div>,
        ],
        ['Tôi quên mật khẩu?', <p key="2">Vào màn Đăng nhập, chọn “Quên mật khẩu” và nhập email. Liên kết đặt lại có hiệu lực 30 phút.</p>],
        ['Tôi không nhận được email xác thực?', <p key="3">Kiểm tra thư mục Spam. Bạn có thể gửi lại email sau 60 giây ở màn Kiểm tra email.</p>],
        ['Vì sao tôi bị đăng xuất?', <p key="4">Mỗi tài khoản đăng nhập tối đa 3 thiết bị. Khi đăng nhập thiết bị thứ 4, phiên cũ nhất sẽ tự đăng xuất.</p>],
        ['Làm sao để đóng góp đề thi?', <p key="5">Đăng nhập, mở menu tài khoản và chọn “Đóng góp của tôi” (cần vai trò Contributor do Moderator/Admin cấp).</p>],
      ]}
    />
  );
}
