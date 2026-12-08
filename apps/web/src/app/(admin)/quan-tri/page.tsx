import { redirect } from 'next/navigation';

/** Logo "IELTS4U · QUẢN TRỊ" và /quan-tri → SCR46 Tổng quan. */
export default function AdminHome() {
  redirect('/quan-tri/tong-quan');
}
