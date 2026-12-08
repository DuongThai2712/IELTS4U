import View from './View';

/** Xuất tĩnh: một bản dựng với id giữ chỗ "_" (xem lib/route.ts). */
export function generateStaticParams() {
  return [{ id: '_', lessonId: '_' }];
}

export default function Page() {
  return <View />;
}
