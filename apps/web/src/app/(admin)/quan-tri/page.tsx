import { redirect } from 'next/navigation';

// "Tổng quan" quản trị chưa xây (Module 5) — tạm vào Người dùng.
export default function AdminHome() {
  redirect('/quan-tri/nguoi-dung');
}
