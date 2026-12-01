<?php

namespace App\Http\Controllers\Api;

use App\Services\Social\NotificationService;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\SecurityEventsService;
use App\Services\SessionCacheService;
use App\Services\SessionService;
use App\Support\ApiError;
use App\Support\Input;
use App\Support\Time;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use OpenSpout\Common\Entity\Row;
use OpenSpout\Writer\XLSX\Writer;

/** SCR12 / SCR13 — quản lý người dùng (Moderator trở lên; một số thao tác chỉ Admin). */
class AdminUsersController extends Controller
{
    private const ROLES = 'USER,CONTRIBUTOR,MODERATOR,ADMIN';

    public function __construct(
        private SessionService $sessions,
        private SessionCacheService $cache,
        private SecurityEventsService $events,
    ) {}

    private function listInput(Request $r): array
    {
        $d = Input::validate($r->query(), [
            'q' => 'nullable|string|max:100',
            'role' => 'nullable|in:'.self::ROLES,
            'sort' => 'nullable|in:created_at:desc,created_at:asc,full_name:asc,full_name:desc',
        ]);
        $d['q'] = isset($d['q']) ? trim($d['q']) : null;
        $d['sort'] ??= 'created_at:desc';
        $d['page'] = Input::int($r->query('page'), 1, 1, 100000);
        $d['page_size'] = Input::int($r->query('page_size'), 10, 1, 100);

        return $d;
    }

    /** byIp: Admin tìm được theo IP lúc đăng ký (SCR39 "Xem tài khoản" điền IP vào ô tìm). */
    private function where(?string $q, ?string $role, bool $byIp): Builder
    {
        return User::query()
            ->when($role, fn ($b) => $b->where('role', $role))
            ->when($q, fn ($b) => $b->where(function ($w) use ($q, $byIp) {
                $like = '%'.addcslashes($q, '%_\\').'%';
                $w->where('full_name', 'like', $like)->orWhere('email', 'like', $like)->orWhere('user_code', mb_strtoupper($q));
                if ($byIp) {
                    $w->orWhere('signup_ip', $q);
                }
            }));
    }

    private function row(User $u): array
    {
        return [
            'id' => $u->id, 'user_code' => $u->user_code, 'full_name' => $u->full_name, 'email' => $u->email,
            'role' => $u->role, 'status' => $u->status, 'created_at' => Time::iso($u->created_at),
            'last_active_at' => Time::iso($u->last_active_at), 'flagged_signup_ip' => $u->flagged_signup_ip,
        ];
    }

    public function index(Request $r): JsonResponse
    {
        $d = $this->listInput($r);
        [$field, $dir] = explode(':', $d['sort']);
        $where = $this->where($d['q'], $d['role'] ?? null, $this->user($r)['role'] === 'ADMIN');
        $total = (clone $where)->count();
        $rows = $where->orderBy($field, $dir)->offset(($d['page'] - 1) * $d['page_size'])->limit($d['page_size'])->get();
        $counts = ['USER' => 0, 'CONTRIBUTOR' => 0, 'MODERATOR' => 0, 'ADMIN' => 0, 'total' => 0];
        foreach (User::query()->select('role', DB::raw('count(*) as n'))->groupBy('role')->get() as $g) {
            $counts[$g->role] = (int) $g->n;
            $counts['total'] += (int) $g->n;
        }

        return response()->json([
            'data' => $rows->map(fn ($u) => $this->row($u)),
            'meta' => ['page' => $d['page'], 'page_size' => $d['page_size'], 'total' => $total, 'total_pages' => (int) ceil($total / $d['page_size']), 'counts_by_role' => $counts],
        ]);
    }

    /** Xuất Excel (chỉ Admin). */
    public function export(Request $r)
    {
        $d = $this->listInput($r);
        if ($r->query('format') !== 'xlsx') {
            throw ApiError::validation(['format' => 'Chỉ hỗ trợ xlsx']);
        }
        $rows = $this->where($d['q'], $d['role'] ?? null, true)->orderByDesc('created_at')->limit(50000)->get();
        // Chặn chèn công thức Excel (formula injection).
        $safe = fn (string $v) => preg_match('/^[=+\-@\t\r]/', $v) ? "'$v" : $v;
        $tmp = tempnam(sys_get_temp_dir(), 'xlsx');
        $w = new Writer;
        $w->openToFile($tmp);
        $w->getCurrentSheet()->setName('Người dùng');
        $w->addRow(Row::fromValues(['Mã', 'Họ tên', 'Email', 'Vai trò', 'Trạng thái', 'Ngày tạo']));
        foreach ($rows as $u) {
            $w->addRow(Row::fromValues([$u->user_code, $safe($u->full_name), $safe($u->email), $u->role, $u->status, Time::iso($u->created_at)]));
        }
        $w->close();
        $actor = $this->user($r);
        $this->events->audit('EXPORT', $actor['id'], 'users', null, ['count' => $rows->count(), 'q' => $d['q'], 'role' => $d['role'] ?? null], $this->ip($r));

        return response()->download($tmp, 'nguoi-dung.xlsx', ['Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])->deleteFileAfterSend();
    }

    public function show(string $id): JsonResponse
    {
        $u = User::find($id) ?? throw ApiError::notFound();

        // Số nội dung đã đóng góp: Module 2 chưa xây, tạm trả 0.
        return response()->json($this->row($u) + ['contributions_count' => 0]);
    }

    /** Moderator chỉ đổi USER ↔ CONTRIBUTOR. Admin đổi mọi vai trò (kể cả gỡ Moderator). Không tự đổi vai trò mình, không hạ Admin cuối cùng. */
    public function role(Request $r, string $id): JsonResponse
    {
        $d = Input::validate($r->all(), ['role' => 'required|in:'.self::ROLES, 'reason' => 'nullable|string|max:500']);
        $actor = $this->user($r);
        if ($id === $actor['id']) {
            throw new ApiError(403, 'CANNOT_CHANGE_OWN_ROLE', 'Bạn không thể tự đổi vai trò của mình');
        }
        $target = User::find($id) ?? throw ApiError::notFound();
        $basic = ['USER', 'CONTRIBUTOR'];
        if ($actor['role'] === 'MODERATOR' && ! (in_array($target->role, $basic, true) && in_array($d['role'], $basic, true))) {
            throw ApiError::forbidden();
        }
        if ($target->role === $d['role']) {
            return response()->json($this->row($target));
        }
        DB::transaction(function () use ($target, $d, $id) {
            if ($target->role === 'ADMIN' && User::query()->where('role', 'ADMIN')->lockForUpdate()->count() <= 1) {
                throw new ApiError(409, 'LAST_ADMIN', 'Không thể hạ cấp Admin cuối cùng');
            }
            User::query()->where('id', $id)->update(['role' => $d['role'], 'token_version' => DB::raw('token_version + 1'), 'updated_at' => Time::db()]);
        });
        $this->cache->invalidateUser($id);
        $this->events->audit('ROLE_CHANGED', $actor['id'], 'user', $id, ['from' => $target->role, 'to' => $d['role'], 'reason' => $d['reason'] ?? null], $this->ip($r));
        $this->events->record('ROLE_CHANGED', $id, $this->ip($r), ['from' => $target->role, 'to' => $d['role'], 'by' => $actor['id']]);
        $roleName = ['USER' => 'User', 'CONTRIBUTOR' => 'Contributor', 'MODERATOR' => 'Moderator', 'ADMIN' => 'Admin'][$d['role']] ?? $d['role'];
        NotificationService::notify($id, 'ROLE_CHANGED', "Vai trò của bạn đã thay đổi thành $roleName", '/tai-khoan/ho-so/', $actor['id'], null, ['role' => $d['role']]);

        return response()->json($this->row(User::find($id)));
    }

    public function lock(Request $r, string $id): JsonResponse
    {
        $d = Input::validate($r->all(), ['reason' => 'required|string|min:1|max:500', 'until' => 'nullable|date'], ['reason.required' => 'Vui lòng nhập lý do']);
        $actor = $this->user($r);
        if ($id === $actor['id']) {
            throw ApiError::forbidden();
        }
        $u = User::find($id) ?? throw ApiError::notFound();
        $u->update(['status' => 'LOCKED', 'lock_reason' => trim($d['reason']), 'locked_until' => isset($d['until']) ? Time::now()->parse($d['until'])->utc() : null, 'updated_at' => Time::now()]);
        $this->sessions->revokeAllForUser($id, 'LOCKED');
        $this->cache->invalidateUser($id);
        $this->events->audit('USER_LOCKED', $actor['id'], 'user', $id, ['reason' => $d['reason'], 'until' => $d['until'] ?? null], $this->ip($r));

        return response()->json($this->row($u));
    }

    public function unlock(Request $r, string $id): JsonResponse
    {
        $u = User::find($id) ?? throw ApiError::notFound();
        $u->update(['status' => $u->email_verified_at ? 'ACTIVE' : 'PENDING_VERIFICATION', 'lock_reason' => null, 'locked_until' => null, 'updated_at' => Time::now()]);
        $this->events->audit('USER_UNLOCKED', $this->user($r)['id'], 'user', $id, null, $this->ip($r));

        return response()->json($this->row($u));
    }

    public function revokeAll(Request $r, string $id): JsonResponse
    {
        $n = $this->sessions->revokeAllForUser($id, 'ADMIN');
        $this->events->audit('SESSIONS_REVOKED', $this->user($r)['id'], 'user', $id, ['count' => $n], $this->ip($r));

        return response()->json(['revoked' => $n]);
    }
}
