import { redirect } from 'next/navigation';

/** "Báo cáo" mặc định mở tab Hệ thống (SCR28). */
export default function Reports() {
  redirect('/quan-tri/bao-cao/he-thong');
}
