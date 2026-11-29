import { GuestInfoPage } from '@/components/guest/GuestInfoPage';

/** SCR47 Về chúng tôi (2056:435). */
export default function AboutPage() {
  return (
    <GuestInfoPage
      current="about"
      title="Về chúng tôi"
      intro="IELTS4U là nền tảng ôn luyện và thi thử IELTS trực tuyến, kết hợp đề sát đề thật với chấm điểm bằng AI."
      sections={[
        ['Sứ mệnh', <p key="1">Giúp người học Việt Nam luyện đủ 4 kỹ năng Nghe, Nói, Đọc, Viết với lộ trình cá nhân hóa và phản hồi nhanh, chi phí thấp.</p>],
        [
          'Điểm khác biệt',
          <div key="2">
            <p>• Giao diện làm bài mô phỏng bài thi IELTS trên máy tính.</p>
            <p>• AI chấm Writing và Speaking theo 4 tiêu chí chính thức, kèm nhận xét chi tiết.</p>
            <p>• Hỗ trợ bài viết tay (OCR) và ghi âm phần Nói.</p>
            <p>• Khóa học, flashcard và diễn đàn để học cùng bạn bè.</p>
          </div>,
        ],
        ['Nội dung được kiểm duyệt', <p key="3">Mọi đề thi, câu hỏi, bài mẫu và bài đăng do cộng đồng đóng góp đều được Moderator hoặc Admin duyệt trước khi hiển thị.</p>],
        ['Đội ngũ', <p key="4">IELTS4U được phát triển bởi nhóm sinh viên trong khuôn khổ môn học IS207.</p>],
      ]}
    />
  );
}
