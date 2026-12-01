<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\ApiError;
use App\Support\Input;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * Realtime (Laravel Reverb, giao thức Pusher) — docs/15 ý 1.
 * Xác thực kênh riêng bằng access token của hệ thống (JWT), không dùng phiên Laravel: chỉ được nghe kênh private-user.{id của mình}.
 */
class RealtimeController extends Controller
{
    /** Thông số kết nối cho web (khóa công khai của ứng dụng Reverb; không có bí mật). */
    public function config(): JsonResponse
    {
        $key = config('broadcasting.connections.reverb.key');

        return response()->json(['enabled' => config('broadcasting.default') === 'reverb' && (bool) $key, 'key' => $key,
            'host' => env('REVERB_CLIENT_HOST') ?: null, 'port' => (int) env('REVERB_CLIENT_PORT', env('REVERB_PORT', 8080)),
            'scheme' => env('REVERB_CLIENT_SCHEME', env('REVERB_SCHEME', 'http'))]);
    }

    public function auth(Request $r): JsonResponse
    {
        $me = $this->user($r)['id'];
        $d = Input::validate($r->all(), ['socket_id' => ['required', 'string', 'regex:/^\d+\.\d+$/'], 'channel_name' => 'required|string|max:100']);
        if ($d['channel_name'] !== "private-user.$me") {
            throw ApiError::forbidden();
        }
        $c = config('broadcasting.connections.reverb');
        $sig = hash_hmac('sha256', $d['socket_id'].':'.$d['channel_name'], (string) $c['secret']);

        return response()->json(['auth' => $c['key'].':'.$sig]);
    }

    /** Nhịp "đang kết nối" (mỗi 60 giây khi tab đang mở) — middleware đã ghi nhận hoạt động; dùng cho trạng thái online. */
    public function ping(): Response
    {
        return response()->noContent();
    }
}
