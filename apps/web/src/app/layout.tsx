import type { Metadata } from 'next';
import { Be_Vietnam_Pro } from 'next/font/google';
import localFont from 'next/font/local';
import './globals.css';
import { AuthProvider } from '@/lib/auth';

const beVietnam = Be_Vietnam_Pro({ subsets: ['latin', 'vietnamese'], weight: ['300', '400', '500', '600', '700'], variable: '--font-be' });
// Sansita One (logo) — next/font/google chưa có trong danh mục nên tự lưu bản TTF từ Google Fonts (OFL).
const sansita = localFont({ src: '../fonts/SansitaOne-Regular.ttf', weight: '400', variable: '--font-sansita' });

export const metadata: Metadata = {
  title: 'IELTS4U',
  description: 'IELTS prep, made simple',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" className={`${beVietnam.variable} ${sansita.variable}`}>
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
