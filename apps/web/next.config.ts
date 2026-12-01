import type { NextConfig } from 'next';

/*
 * Giao diện được xuất thành HTML/CSS/JS tĩnh (output: 'export') và do máy chủ PHP (Laravel) phục vụ.
 * Node.js chỉ dùng để build và chạy máy chủ phát triển — không chạy ở môi trường thật (quy định đồ án).
 * Header bảo mật (CSP…) do Laravel gắn: apps/server/app/Http/Middleware/SecurityHeaders.php.
 */
const API_ORIGIN = process.env.API_ORIGIN ?? 'http://localhost:8000';
const dev = process.env.NODE_ENV === 'development';

const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  poweredByHeader: false,
  // Chỉ khi `next dev`: chuyển /api/v1 sang Laravel để cookie cùng origin hoạt động.
  ...(dev ? { async rewrites() { return [{ source: '/api/v1/:path*', destination: `${API_ORIGIN}/api/v1/:path*` }]; } } : {}),
};

export default nextConfig;
