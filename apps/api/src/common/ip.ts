import ipaddr from 'ipaddr.js';

/** Chuẩn hóa IP để đếm giới hạn: IPv6 gom theo /64 (docs/02 mục 11.3). */
export function ipBucket(ip: string): string {
  try {
    let addr = ipaddr.parse(ip);
    if (addr.kind() === 'ipv6' && (addr as ipaddr.IPv6).isIPv4MappedAddress()) addr = (addr as ipaddr.IPv6).toIPv4Address();
    if (addr.kind() === 'ipv4') return addr.toString();
    const parts = (addr as ipaddr.IPv6).parts.slice(0, 4).map((p) => p.toString(16));
    return `${parts.join(':')}::/64`;
  } catch {
    return ip;
  }
}

/** Che IP khi hiển thị cho người dùng: 113.xx.xx.xx */
export function maskIp(ip: string): string {
  try {
    const addr = ipaddr.process(ip);
    if (addr.kind() === 'ipv4') return `${addr.toString().split('.')[0]}.xx.xx.xx`;
    return `${(addr as ipaddr.IPv6).parts[0].toString(16)}:xxxx:…`;
  } catch {
    return 'xx.xx.xx.xx';
  }
}

export function ipInCidr(ip: string, cidr: string): boolean {
  try {
    const addr = ipaddr.process(ip);
    const [range, bits] = ipaddr.parseCIDR(cidr.includes('/') ? cidr : `${cidr}/${cidr.includes(':') ? 128 : 32}`);
    if (addr.kind() !== range.kind()) return false;
    return addr.match([range, bits]);
  } catch {
    return false;
  }
}

/** Che email trong log/response: **@gmail.com */
export const maskEmail = (email: string) => `**@${email.split('@')[1] ?? ''}`;
