<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\IpBlock;
use App\Models\LoginHistory;
use App\Models\SecurityEvent;
use App\Models\User;
use App\Services\IpBlockService;
use App\Services\SecurityEventsService;
use App\Services\SessionService;
use App\Services\SettingsService;
use App\Support\ApiError;
use App\Support\Crypto;
use App\Support\Input;
use App\Support\Ip;
use App\Support\Time;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/** SCR39 — bảo mật & phiên (chỉ Admin). */
class AdminSecurityController extends Controller
{
    public function __construct(
        private SettingsService $settings,
        private IpBlockService $ipBlocks,
        private SecurityEventsService $events,
        private SessionService $sessions,
    ) {}

    private function activeBlocks()
    {
        return IpBlock::query()->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', Time::db()))->get();
    }

    /** 4 chỉ số tổng quan. */
    public function summary(): JsonResponse
    {
        $now = Time::now();

        return response()->json([
            'active_sessions' => $this->sessions->active()->count(),
            'failed_logins_24h' => LoginHistory::query()->where('success', false)->where('created_at', '>=', Time::db($now->subDay()))->count(),
            'locked_accounts' => User::query()->where(fn ($q) => $q->where('status', 'LOCKED')->orWhere('locked_until', '>', Time::db($now)))->count(),
            'blocked_ips' => $this->activeBlocks()->count(),
        ]);
    }

    /** Phát hiện nhiều tài khoản tạo từ 1 IP. */
    public function ipSignups(Request $r): JsonResponse
    {
        $d = Input::validate($r->query(), ['window' => 'nullable|in:1h,24h,7d']);
        $min = Input::int($r->query('min_accounts'), 2, 2, 1000);
        $secs = ['1h' => 3600, '24h' => 86400, '7d' => 7 * 86400][$d['window'] ?? '24h'];
        $users = User::query()->where('created_at', '>=', Time::db(Time::now()->subSeconds($secs)))->whereNotNull('signup_ip')
            ->orderByDesc('created_at')->limit(10000)->get(['id', 'full_name', 'email', 'signup_ip', 'created_at']);
        $blocks = $this->activeBlocks();
        $cfg = $this->settings->security();
        $data = $users->groupBy('signup_ip')->filter(fn ($list) => $list->count() >= $min)->map(function ($list, $ip) use ($blocks, $cfg) {
            $block = $blocks->first(fn ($b) => Ip::inCidr($ip, $b->cidr));

            return [
                'ip' => $ip,
                'ip_masked' => Ip::mask($ip),
                'account_count' => $list->count(),
                // Đã chặn / Bắt CAPTCHA / Theo dõi (SCR39).
                'status' => $block ? 'BLOCKED' : ($list->count() >= $cfg['signup_per_ip']['captcha_after'] ? 'CAPTCHA' : 'WATCH'),
                'block_id' => $block?->id,
                'accounts' => $list->map(fn ($u) => ['id' => $u->id, 'full_name' => $u->full_name, 'email' => $u->email, 'created_at' => Time::iso($u->created_at)])->values(),
                'first_at' => Time::iso($list->last()->created_at),
                'last_at' => Time::iso($list->first()->created_at),
            ];
        })->sortByDesc('account_count')->values();

        return response()->json(['data' => $data]);
    }

    public function events(Request $r): JsonResponse
    {
        $d = Input::validate($r->query(), ['type' => 'nullable|string|max:40', 'from' => 'nullable|date_format:Y-m-d', 'to' => 'nullable|date_format:Y-m-d']);
        $page = Input::int($r->query('page'), 1, 1, 100000);
        $size = Input::int($r->query('page_size'), 20, 1, 100);
        // Ngày theo giờ Việt Nam (UTC+7).
        $q = SecurityEvent::query()
            ->when($d['type'] ?? null, fn ($b, $t) => $b->where('type', $t))
            ->when($d['from'] ?? null, fn ($b, $f) => $b->where('created_at', '>=', Time::db(CarbonImmutable::parse("{$f}T00:00:00+07:00"))))
            ->when($d['to'] ?? null, fn ($b, $t) => $b->where('created_at', '<', Time::db(CarbonImmutable::parse("{$t}T00:00:00+07:00")->addDay())));
        $total = (clone $q)->count();
        $rows = $q->orderByDesc('created_at')->offset(($page - 1) * $size)->limit($size)->get();
        $users = User::query()->whereIn('id', $rows->pluck('user_id')->filter()->unique())->get(['id', 'full_name', 'email'])->keyBy('id');

        return response()->json([
            'data' => $rows->map(fn ($e) => [
                'id' => $e->id, 'type' => $e->type, 'user_id' => $e->user_id,
                'user' => ($u = $users->get($e->user_id)) ? ['full_name' => $u->full_name, 'email' => $u->email] : null,
                'ip' => $e->ip ? Ip::mask($e->ip) : null, 'details' => $e->details, 'created_at' => Time::iso($e->created_at),
            ]),
            'meta' => ['page' => $page, 'page_size' => $size, 'total' => $total, 'total_pages' => (int) ceil($total / $size)],
        ]);
    }

    public function blocks(): JsonResponse
    {
        return response()->json(['data' => IpBlock::query()->orderByDesc('created_at')->get()->map(fn ($b) => [
            'id' => $b->id, 'cidr' => $b->cidr, 'reason' => $b->reason, 'expires_at' => Time::iso($b->expires_at), 'created_at' => Time::iso($b->created_at),
        ])]);
    }

    public function block(Request $r): JsonResponse
    {
        $d = Input::validate($r->all(), ['cidr' => 'required|string|max:64', 'reason' => 'required|string|min:1|max:500', 'expires_at' => 'nullable|date']);
        $range = Ip::parseCidr($d['cidr']);
        if (! $range) {
            throw ApiError::validation(['cidr' => 'IP hoặc dải IP không hợp lệ']);
        }
        // An toàn: không cho chặn dải quá rộng hoặc dải chứa chính IP của người thao tác (tránh tự khóa khu quản trị).
        if (str_contains($d['cidr'], '/') && $range[1] < (strlen($range[0]) === 4 ? 16 : 32)) {
            throw ApiError::validation(['cidr' => 'Dải IP quá rộng (tối thiểu /16 với IPv4, /32 với IPv6)']);
        }
        if (Ip::inCidr($this->ip($r), $d['cidr'])) {
            throw ApiError::validation(['cidr' => 'Không thể chặn IP bạn đang dùng']);
        }
        $actor = $this->user($r);
        $row = IpBlock::create(['id' => Crypto::newId(), 'cidr' => $d['cidr'], 'reason' => trim($d['reason']), 'expires_at' => isset($d['expires_at']) ? CarbonImmutable::parse($d['expires_at'])->utc() : null, 'created_by' => $actor['id'], 'created_at' => Time::now()]);
        $this->ipBlocks->invalidate();
        $this->events->record('IP_BLOCKED', null, $d['cidr'], ['by' => $actor['id'], 'reason' => $d['reason']]);
        $this->events->audit('IP_BLOCKED', $actor['id'], 'ip_block', $row->id, ['cidr' => $d['cidr']], $this->ip($r));

        return response()->json(['id' => $row->id], 201);
    }

    public function unblock(Request $r, string $id): Response
    {
        if (! IpBlock::query()->where('id', $id)->delete()) {
            throw ApiError::notFound();
        }
        $this->ipBlocks->invalidate();
        $this->events->audit('IP_UNBLOCKED', $this->user($r)['id'], 'ip_block', $id, null, $this->ip($r));

        return response()->noContent();
    }

    public function getSettings(): JsonResponse
    {
        return response()->json($this->settings->security());
    }

    public function putSettings(Request $r): JsonResponse
    {
        $d = Input::validate($r->all(), SettingsService::RULES);
        $d['session_idle_days'] ??= 30;
        if ($d['signup_per_ip']['block_after'] <= $d['signup_per_ip']['captcha_after']) {
            throw ApiError::validation(['signup_per_ip.block_after' => 'Ngưỡng chặn phải lớn hơn ngưỡng CAPTCHA']);
        }
        $value = ['max_sessions_per_user' => $d['max_sessions_per_user'], 'session_idle_days' => $d['session_idle_days'], 'login_max_failures' => $d['login_max_failures'], 'login_lock_minutes' => $d['login_lock_minutes'], 'signup_per_ip' => ['window_minutes' => $d['signup_per_ip']['window_minutes'], 'captcha_after' => $d['signup_per_ip']['captcha_after'], 'block_after' => $d['signup_per_ip']['block_after']]];
        $actor = $this->user($r);
        $this->settings->setSecurity($value, $actor['id']);
        $this->events->audit('SETTINGS_CHANGED', $actor['id'], 'settings', 'security', $value, $this->ip($r));

        return response()->json($value);
    }
}
