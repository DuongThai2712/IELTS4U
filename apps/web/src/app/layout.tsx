import type { Metadata } from 'next';
import { Be_Vietnam_Pro, Cinzel, Coiny, Inter, Plus_Jakarta_Sans } from 'next/font/google';
import localFont from 'next/font/local';
import './globals.css';
import { AuthProvider } from '@/lib/auth';
import { GlobalToasts } from '@/components/GlobalToasts';
import { PageViewBeacon } from '@/components/PageViewBeacon';

const cinzel = Cinzel({ subsets: ['latin'], weight: '700', variable: '--font-cinzel' });
const inter = Inter({ subsets: ['latin', 'vietnamese'], weight: ['400', '500', '600', '700'], variable: '--font-inter' });
const coiny = Coiny({ subsets: ['latin', 'vietnamese'], weight: '400', variable: '--font-coiny' });
const jakarta = Plus_Jakarta_Sans({ subsets: ['latin', 'vietnamese'], weight: '700', variable: '--font-jakarta' });
const beVietnam = Be_Vietnam_Pro({ subsets: ['latin', 'vietnamese'], weight: ['300', '400', '500', '600', '700'], variable: '--font-be' });
// Sansita One (logo) — next/font/google chưa có trong danh mục nên tự lưu bản TTF từ Google Fonts (OFL).
// BBH Hegarty (tiêu đề IELTS SPEAKING TEST) — next/font/google chưa có, lưu TTF từ Google Fonts (OFL).
const hegarty = localFont({ src: '../fonts/BBHHegarty-Regular.ttf', weight: '400', variable: '--font-hegarty' });
const sansita = localFont({ src: '../fonts/SansitaOne-Regular.ttf', weight: '400', variable: '--font-sansita' });

export const metadata: Metadata = {
  title: 'IELTS4U',
  description: 'IELTS prep, made simple',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" className={`${beVietnam.variable} ${sansita.variable} ${cinzel.variable} ${inter.variable} ${jakarta.variable} ${coiny.variable} ${hegarty.variable}`}>
      <body>
        <AuthProvider>{children}<GlobalToasts /></AuthProvider>
        <PageViewBeacon />
      </body>
    </html>
  );
}
