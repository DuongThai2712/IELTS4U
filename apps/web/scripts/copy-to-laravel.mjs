// Chép bản xuất tĩnh (out/) vào apps/server/public để Laravel phục vụ.
// Ghi danh sách mục đã chép vào public/.web-export.json để lần sau xóa đúng các mục cũ
// (không đụng index.php, .htaccess, robots.txt của Laravel).
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = fileURLToPath(new URL('../out', import.meta.url));
const pub = fileURLToPath(new URL('../../server/public', import.meta.url));
const manifest = join(pub, '.web-export.json');
const KEEP = new Set(['index.php', '.htaccess', 'robots.txt', '.web-export.json']);

if (!existsSync(out)) throw new Error('Chưa có thư mục out/ — chạy `next build` trước');
if (existsSync(manifest)) for (const name of JSON.parse(readFileSync(manifest, 'utf8'))) if (!KEEP.has(name)) rmSync(join(pub, name), { recursive: true, force: true });
const names = readdirSync(out).filter((n) => !KEEP.has(n));
for (const name of names) cpSync(join(out, name), join(pub, name), { recursive: true });
writeFileSync(manifest, JSON.stringify(names, null, 2));
console.log(`Đã chép ${names.length} mục giao diện tĩnh vào ${pub}`);
