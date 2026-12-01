import type { Role } from './auth';

export const ROLE_LABEL: Record<Role, string> = { USER: 'User', CONTRIBUTOR: 'Contributor', MODERATOR: 'Moderator', ADMIN: 'Admin' };
export const ROLES: Role[] = ['USER', 'CONTRIBUTOR', 'MODERATOR', 'ADMIN'];

/** Quyền theo vai trò — chữ lấy từ SCR13 (Contributor) và MD2 (Moderator). Mỗi vai trò kế thừa vai trò dưới. */
export const ROLE_PERMS: Record<Role, string[]> = {
  USER: ['Học, thi thử, kết bạn, nhắn tin'],
  CONTRIBUTOR: ['Học, thi thử, kết bạn, nhắn tin', 'Đóng góp nội dung (câu hỏi, bài tập) vào hàng chờ duyệt'],
  MODERATOR: ['Học, thi thử, kết bạn, nhắn tin', 'Đóng góp nội dung (câu hỏi, bài tập) vào hàng chờ duyệt', 'Duyệt / từ chối nội dung'],
  // Admin cao hơn Moderator: gỡ được Moderator và có các quyền quản trị còn lại (chủ dự án, vòng 19).
  ADMIN: [
    'Học, thi thử, kết bạn, nhắn tin',
    'Đóng góp nội dung (câu hỏi, bài tập) vào hàng chờ duyệt',
    'Duyệt / từ chối nội dung',
    'Đổi mọi vai trò, kể cả gỡ quyền Moderator',
    'Khóa tài khoản, chặn IP, cấu hình bảo mật',
  ],
};

/** Thời gian tương đối như Figma: "5 phút trước", "2 giờ trước", "Hôm qua", "3 ngày trước", "1 tuần trước". */
export function relTime(iso: string | null): string {
  if (!iso) return '—';
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'Vừa xong';
  if (m < 60) return `${m} phút trước`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} giờ trước`;
  const d = Math.floor(h / 24);
  if (d === 1) return 'Hôm qua';
  if (d < 7) return `${d} ngày trước`;
  if (d < 30) return `${Math.floor(d / 7)} tuần trước`;
  if (d < 365) return `${Math.floor(d / 30)} tháng trước`;
  return `${Math.floor(d / 365)} năm trước`;
}

export const vnDate = (iso: string) => new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' });

/** Ô màu avatar mặc định trong bảng SCR12 (7 màu của Figma), chọn ổn định theo id. */
export function avatarSwatch(id: string): string {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `/figma/admin/av${(h % 7) + 1}.svg`;
}
