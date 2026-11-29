'use client';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import authStyles from '@/components/auth/AuthShell.module.css';
import { Button } from '@/components/Button';
import { GuestFooter } from '@/components/guest/GuestFooter';
import { useAuth } from '@/lib/auth';
import s from './page.module.css';

/** SCR01 — trang chủ cho khách. Đã đăng nhập thì vào SCR44 Trang chủ (vòng 8, E1). */
export default function Landing() {
  const { me, ready } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (ready && me) router.replace('/trang-chu');
  }, [ready, me, router]);
  if (!ready || me) return null;

  return (
    <div className={s.page}>
      <div className={s.canvas}>
        <div className={`${authStyles.logo} ${s.logo}`} aria-label="IELTS4U">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/figma/logo-pen.svg" alt="" />
          <span className={authStyles.logoText}>IELTS4U</span>
        </div>
        <Image src="/figma/mascot-panda.png" alt="Linh vật IELTS4U" width={300} height={337} priority className={`${s.abs} ${s.mascot}`} />
        <div className={`${s.abs} ${s.hero}`}>
          <h1 className={s.heroTitle}>Ôn luyện &amp; thi thử IELTS cùng AI</h1>
          <Button size="M" width={300} onClick={() => router.push('/dang-nhap')}>
            Đăng nhập
          </Button>
          <Button size="M" width={300} variant="Secondary" onClick={() => router.push('/dang-ky')}>
            Đăng kí
          </Button>
        </div>

        <section className={`${s.abs} ${s.row}`} style={{ top: 647 }}>
          <div className={s.text}>
            <h2>Lộ trình cá nhân hóa</h2>
            <p>Dựa trên trình độ đầu vào và mục tiêu band điểm của riêng bạn, IELTS4U tự động thiết kế bài học phù hợp giúp bạn tiến bộ mỗi ngày</p>
          </div>
          <Image src="/figma/landing-roadmap.png" alt="" width={189} height={250} />
        </section>
        <section className={`${s.abs} ${s.row}`} style={{ top: 1025 }}>
          <Image src="/figma/landing-skills.png" alt="" width={250} height={222} className={s.flip} />
          <div className={s.text}>
            <h2>Luyện toàn diện 4 kỹ năng</h2>
            <p className={s.narrow}>Cung cấp đầy đủ các dạng bài tập Nghe, Nói, Đọc, Viết chuẩn cấu trúc đề thi IELTS thực tế</p>
          </div>
        </section>
        <section className={`${s.abs} ${s.row}`} style={{ top: 1375 }}>
          <div className={s.text}>
            <h2>Theo dõi tiến độ</h2>
            <p className={s.narrow}>Đánh giá và phân tích kết quả học tập mỗi ngày, giúp bạn thấy rõ sự cải thiện và điểm cần khắc phục</p>
          </div>
          <Image src="/figma/landing-progress.png" alt="" width={157} height={200} />
        </section>

        <GuestFooter className={s.abs} style={{ left: 0, top: 1780 }} />
      </div>
    </div>
  );
}
