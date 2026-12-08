<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\LearningGoal;
use App\Models\LoginHistory;
use App\Models\Session;
use App\Models\Upload;
use App\Models\User;
use App\Services\SessionService;
use App\Services\Social\SocialService;
use App\Services\StorageService;
use App\Services\UploadsService;
use App\Support\ApiError;
use App\Support\Input;
use App\Support\Ip;
use App\Support\Time;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/** Hồ sơ, mục tiêu học tập, phiên đăng nhập của chính mình (docs/02 mục 3.4–3.6). */
class MeController extends Controller
{
    private const BANDS = ['5.0', '5.5', '6.0', '6.5', '7.0', '7.5', '8.0+'];

    private const LEVELS = ['A2', 'B1', 'B2', 'C1', 'UNKNOWN'];

    public function __construct(private SessionService $sessions) {}

    private function profile(User $u): array
    {
        return [
            'id' => $u->id,
            'user_code' => $u->user_code,
            'email' => $u->email,
            'full_name' => $u->full_name,
            'display_name' => $u->display_name ?? $u->full_name,
            'birth_date' => Time::date($u->birth_date),
            'bio' => $u->bio,
            'avatar_url' => app(SocialService::class)->avatarUrl($u->avatar_key),
            'role' => $u->role,
            'created_at' => Time::iso($u->created_at),
        ];
    }

    public function show(Request $r): JsonResponse
    {
        return response()->json($this->profile(User::findOrFail($this->user($r)['id'])));
    }

    public function update(Request $r): JsonResponse
    {
        $d = Input::validate($r->all(), [
            'display_name' => 'required|string|min:1|max:100',
            'birth_date' => 'nullable|date_format:Y-m-d',
            'bio' => 'nullable|string|max:160',
        ], ['display_name.required' => 'Vui lòng nhập tên hiển thị', 'bio.max' => 'Giới thiệu tối đa 160 ký tự']);
        $u = User::findOrFail($this->user($r)['id']);
        $u->update(['display_name' => $d['display_name'], 'birth_date' => $d['birth_date'] ?? null, 'bio' => $d['bio'] ?? null, 'updated_at' => Time::now()]);

        return response()->json($this->profile($u));
    }

    /**
     * MD06 · Đổi ảnh đại diện: web cắt vùng vuông rồi tải lên (purpose=avatar, ảnh được mã hóa lại ở máy chủ),
     * sau đó gọi API này với upload_id. Chỉ nhận tệp AVATAR của chính người dùng.
     */
    public function putAvatar(Request $r, UploadsService $uploads, StorageService $storage): JsonResponse
    {
        $d = Input::validate($r->all(), ['upload_id' => 'required|string|max:26']);
        $me = User::findOrFail($this->user($r)['id']);
        $up = $uploads->own($me->id, $d['upload_id'], 'AVATAR');
        $old = $me->avatar_key;
        $me->update(['avatar_key' => $up->storage_key, 'updated_at' => Time::now()]);
        // Ảnh cũ không còn dùng: xóa tệp và bản ghi tải lên.
        if ($old && $old !== $up->storage_key) {
            Upload::query()->where(['owner_id' => $me->id, 'storage_key' => $old])->delete();
            rescue(fn () => $storage->remove($old), report: false);
        }

        return response()->json($this->profile($me));
    }

    private function goal(string $userId): ?array
    {
        $g = LearningGoal::find($userId);

        return $g ? [
            'target_band' => $g->target_band,
            'exam_date' => Time::date($g->exam_date),
            'current_level' => $g->current_level,
            'priority_skills' => $g->priority_skills,
            'daily_study_minutes' => $g->daily_study_minutes,
            'reminder' => ['enabled' => $g->reminder_enabled, 'time' => $g->reminder_time, 'timezone' => $g->reminder_timezone],
        ] : null;
    }

    public function goals(Request $r): JsonResponse
    {
        $g = $this->goal($this->user($r)['id']);

        // Chưa đặt mục tiêu → trả JSON null (response()->json(null) sẽ ra "{}" làm web hiểu nhầm là có mục tiêu).
        return $g === null ? JsonResponse::fromJsonString('null') : response()->json($g);
    }

    public function putGoals(Request $r): JsonResponse
    {
        // "Hôm nay" theo giờ Việt Nam (UTC+7).
        $today = Time::now()->addHours(7)->format('Y-m-d');
        $d = Input::validate($r->all(), [
            'target_band' => ['required', 'in:'.implode(',', self::BANDS)],
            'exam_date' => ['nullable', 'date_format:Y-m-d', "after_or_equal:$today"],
            'current_level' => ['nullable', 'in:'.implode(',', self::LEVELS)],
            'priority_skills' => 'present|array|max:4',
            'priority_skills.*' => 'in:LISTENING,READING,WRITING,SPEAKING',
            'daily_study_minutes' => 'nullable|integer|in:15,30,60,90',
            'reminder' => 'sometimes|array',
            'reminder.enabled' => 'required_with:reminder|boolean',
            'reminder.time' => ['nullable', 'regex:/^([01]\d|2[0-3]):[0-5]\d$/'],
            'reminder.timezone' => 'sometimes|in:Asia/Ho_Chi_Minh',
        ], ['exam_date.after_or_equal' => 'Ngày thi phải từ hôm nay trở đi']);
        $rem = ($d['reminder'] ?? []) + ['enabled' => false, 'time' => null, 'timezone' => 'Asia/Ho_Chi_Minh'];
        if ($rem['enabled'] && ! $rem['time']) {
            throw ApiError::validation(['reminder.time' => 'Vui lòng chọn giờ nhắc']);
        }
        $uid = $this->user($r)['id'];
        LearningGoal::updateOrCreate(['user_id' => $uid], [
            'target_band' => $d['target_band'], 'exam_date' => $d['exam_date'] ?? null, 'current_level' => $d['current_level'] ?? null,
            'priority_skills' => $d['priority_skills'], 'daily_study_minutes' => $d['daily_study_minutes'] ?? null,
            'reminder_enabled' => (bool) $rem['enabled'], 'reminder_time' => $rem['time'], 'reminder_timezone' => $rem['timezone'], 'updated_at' => Time::now(),
        ]);

        return response()->json($this->goal($uid));
    }

    public function sessions(Request $r): JsonResponse
    {
        $u = $this->user($r);
        $list = $this->sessions->active($u['id'])->orderByDesc('last_active_at')->get();

        return response()->json(['data' => $list->map(fn (Session $s) => [
            'id' => $s->id, 'device' => $s->device_name, 'location' => $s->location, 'ip' => Ip::mask($s->ip),
            'last_active_at' => Time::iso($s->last_active_at), 'is_current' => $s->id === $u['sid'],
        ])->values()]);
    }

    public function revokeOne(Request $r, string $id): Response
    {
        // Kiểm tra quyền sở hữu ở tầng dữ liệu (chống IDOR).
        $s = Session::query()->where('id', $id)->where('user_id', $this->user($r)['id'])->whereNull('revoked_at')->first();
        if (! $s) {
            throw ApiError::notFound();
        }
        $this->sessions->revoke([$s->id], 'USER_REVOKED');

        return response()->noContent();
    }

    public function revokeOthers(Request $r): JsonResponse
    {
        if ($r->query('scope') !== 'others') {
            throw ApiError::validation(['scope' => 'Chỉ hỗ trợ scope=others']);
        }
        $u = $this->user($r);

        return response()->json(['revoked' => $this->sessions->revokeAllForUser($u['id'], 'USER_REVOKED', $u['sid'])]);
    }

    public function loginHistory(Request $r): JsonResponse
    {
        $take = min(max((int) $r->query('limit', 20) ?: 20, 1), 50);
        $rows = LoginHistory::query()->where('user_id', $this->user($r)['id'])->orderByDesc('created_at')->limit($take)->get();

        return response()->json(['data' => $rows->map(fn ($h) => ['device' => $h->device_name, 'ip' => Ip::mask($h->ip), 'success' => $h->success, 'created_at' => Time::iso($h->created_at)])]);
    }
}
