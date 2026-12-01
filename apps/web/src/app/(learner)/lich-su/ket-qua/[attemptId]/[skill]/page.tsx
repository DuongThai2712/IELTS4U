import View from './View';

/** Xuất tĩnh: chỉ dựng một bản với tham số giữ chỗ "_"; máy chủ trả bản này cho mọi id (xem lib/route.ts). */
export function generateStaticParams() {
  return [{ attemptId: '_', skill: '_' }];
}

export default function Page() {
  return <View />;
}
