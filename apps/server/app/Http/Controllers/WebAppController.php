<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Phục vụ giao diện web đã xuất tĩnh (apps/web → public/). Tệp tĩnh (_next/, figma/, …) do máy chủ web
 * trả trực tiếp; controller này lo các trang HTML và gói dữ liệu điều hướng (index.txt) của chúng.
 * Trang có tham số (vd. /thi-thu/{id}) chỉ có một bản dựng sẵn với tham số giữ chỗ "_".
 */
class WebAppController extends Controller
{
    /** Mẫu đường dẫn động → thư mục bản dựng sẵn. */
    private const DYNAMIC = [
        '#^thi-thu/[^/]+/danh-gia$#' => 'thi-thu/_/danh-gia',
        '#^thi-thu/[^/]+$#' => 'thi-thu/_',
        '#^lam-bai/[^/]+$#' => 'lam-bai/_',
        '#^lich-su/ket-qua/[^/]+/[^/]+$#' => 'lich-su/ket-qua/_/_',
        '#^lich-su/ket-qua/[^/]+$#' => 'lich-su/ket-qua/_',
        '#^quan-tri/nguoi-dung/[^/]+$#' => 'quan-tri/nguoi-dung/_',
        '#^dong-gop/sua/[^/]+$#' => 'dong-gop/sua/_',
        '#^khoa-hoc/[^/]+/bai/[^/]+$#' => 'khoa-hoc/_/bai/_',
        '#^khoa-hoc/[^/]+/danh-gia$#' => 'khoa-hoc/_/danh-gia',
        '#^khoa-hoc/[^/]+$#' => 'khoa-hoc/_',
        '#^dong-gop/khoa-hoc/[^/]+$#' => 'dong-gop/khoa-hoc/_',
        '#^quan-tri/noi-dung/khoa-hoc/[^/]+$#' => 'quan-tri/noi-dung/khoa-hoc/_',
        '#^dien-dan/[^/]+$#' => 'dien-dan/_',
        '#^tin-nhan/[^/]+$#' => 'tin-nhan/_',
        '#^quan-tri/noi-dung/xem/[^/]+$#' => 'quan-tri/noi-dung/xem/_',
        '#^quan-tri/noi-dung/soan-de/[^/]+$#' => 'quan-tri/noi-dung/soan-de/_',
    ];

    public function __invoke(Request $r): Response
    {
        // Dùng đường dẫn gốc của URL: máy chủ PHP dựng sẵn (php artisan serve) tính sai base path
        // khi một phần đường dẫn trùng thư mục có thật trong public/.
        $path = trim(rawurldecode((string) parse_url((string) $r->server('REQUEST_URI'), PHP_URL_PATH)), '/');
        if (str_starts_with($path, 'api/') || str_contains($path, '..')) {
            abort(404);
        }
        $file = 'index.html';
        if (preg_match('#^(.*?)/?(index\.txt)$#', $path, $m)) {
            [$path, $file] = [trim($m[1], '/'), 'index.txt'];
        }
        $dir = $path === '' ? '' : $path;
        if (! is_file($this->public($dir, $file)) && $dir !== '' && ! is_file($this->public($dir, 'index.html'))) {
            foreach (self::DYNAMIC as $re => $target) {
                if (preg_match($re, $dir)) {
                    $dir = $target;
                    break;
                }
            }
        }
        $p = $this->public($dir, $file);
        $status = 200;
        if (! is_file($p)) {
            $p = public_path('404.html');
            $status = 404;
            $file = 'index.html';
            if (! is_file($p)) {
                abort(404);
            }
        }

        return response()->file($p, [
            'Content-Type' => $file === 'index.txt' ? 'text/plain; charset=utf-8' : 'text/html; charset=utf-8',
            'Cache-Control' => 'no-cache',
        ])->setStatusCode($status);
    }

    private function public(string $dir, string $file): string
    {
        return public_path(($dir === '' ? '' : $dir.'/').$file);
    }
}
