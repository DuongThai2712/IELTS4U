<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Middleware\Authenticate;
use App\Models\Upload;
use App\Services\RateLimitService;
use App\Services\StorageService;
use App\Services\UploadsService;
use App\Support\ApiError;
use App\Support\Input;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Throwable;

/** Tải tệp lên và lấy URL ký tạm thời (docs/02 mục 1.6). */
class UploadsController extends Controller
{
    public function __construct(private UploadsService $uploads, private StorageService $storage, private RateLimitService $rl) {}

    /** POST /uploads (multipart: purpose, file) → 201 { upload_id, status, mime, size }. */
    public function store(Request $r): JsonResponse
    {
        $d = Input::validate($r->only('purpose'), ['purpose' => 'required|in:'.implode(',', array_keys(UploadsService::PURPOSE_FROM_API))]);
        $file = $r->file('file');
        if (! $file || ! $file->isValid()) {
            throw ApiError::validation(['file' => 'Vui lòng chọn tệp']);
        }
        $u = $this->user($r);
        $purpose = UploadsService::PURPOSE_FROM_API[$d['purpose']];
        if (in_array($purpose, UploadsService::AUTHOR_PURPOSES, true) && Authenticate::ROLE_RANK[$u['role']] < Authenticate::ROLE_RANK['CONTRIBUTOR']) {
            throw ApiError::forbidden();
        }
        if ($file->getSize() > UploadsService::rule($purpose)[0]) {
            throw new ApiError(413, 'FILE_TOO_LARGE', 'Tệp quá lớn ('.UploadsService::rule($purpose)[2].')');
        }
        $this->rl->consume("upload:{$u['id']}", 120, 3600, 'Bạn tải tệp quá nhiều lần. Vui lòng thử lại sau.');
        $up = $this->uploads->create($u['id'], $purpose, (string) file_get_contents($file->getRealPath()), $file->getClientOriginalName());

        return response()->json(['upload_id' => $up->id, 'status' => $up->status, 'mime' => $up->mime, 'size' => $up->size], 201);
    }

    /** URL ký tạm thời 5 phút. Chủ tệp hoặc Moderator trở lên. */
    public function url(Request $r, string $id): JsonResponse
    {
        $u = $this->user($r);
        $f = Upload::find($id);
        if (! $f || ($f->owner_id !== $u['id'] && Authenticate::ROLE_RANK[$u['role']] < Authenticate::ROLE_RANK['MODERATOR'])) {
            throw ApiError::notFound();
        }

        return response()->json($this->storage->signedUrl($f->storage_key, $f->mime));
    }

    /** Phục vụ tệp theo URL ký (driver local). Không cần đăng nhập: chữ ký là quyền truy cập. */
    public function raw(Request $r)
    {
        $d = Input::validate($r->query(), ['key' => 'required|string|max:300', 'exp' => 'required|integer', 'type' => 'required|string|max:120', 'sig' => 'required|string|max:100']);
        if (! $this->storage->verify($d['key'], (int) $d['exp'], $d['type'], $d['sig'])) {
            throw new ApiError(403, 'URL_EXPIRED', 'Liên kết đã hết hạn');
        }
        try {
            $buf = $this->storage->get($d['key']);
        } catch (Throwable) {
            throw ApiError::notFound();
        }

        return response($buf, 200, [
            'Content-Type' => $d['type'], 'Cache-Control' => 'private, max-age=300', 'X-Content-Type-Options' => 'nosniff',
            'Content-Disposition' => 'inline', 'Content-Security-Policy' => "default-src 'none'; sandbox", 'Accept-Ranges' => 'none',
        ]);
    }
}
