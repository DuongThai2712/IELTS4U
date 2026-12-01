<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Content;
use App\Models\Report;
use App\Models\User;
use App\Services\Analytics\Period;
use App\Services\Analytics\ReportsService;
use App\Services\Content\ContentService;
use App\Services\RateLimitService;
use App\Services\SecurityEventsService;
use App\Support\ApiError;
use App\Support\Input;
use App\Support\Time;
use App\Support\Xlsx;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Module 5 phía quản trị: SCR46 Tổng quan, SCR28 Hệ thống, SCR26 Nội dung đóng góp, Nhật ký hoạt động, DD13 Tìm kiếm. */
class AdminReportsController extends Controller
{
    public const ACTIONS = [
        'ROLE_CHANGED' => 'Đổi vai trò', 'CONTENT_APPROVE' => 'Duyệt nội dung', 'CONTENT_REJECT' => 'Từ chối nội dung', 'CONTENT_REMOVE' => 'Gỡ nội dung',
        'CONTENT_RESTORE' => 'Khôi phục nội dung', 'CONTENT_ESCALATE' => 'Gửi Admin duyệt', 'EXPORT' => 'Xuất dữ liệu', 'ADMIN_LOGIN' => 'Đăng nhập quản trị',
        'USER_LOCKED' => 'Khóa tài khoản', 'USER_UNLOCKED' => 'Mở khóa tài khoản', 'SESSIONS_REVOKED' => 'Thu hồi phiên', 'IP_BLOCKED' => 'Chặn IP', 'IP_UNBLOCKED' => 'Bỏ chặn IP',
        'SETTINGS_CHANGED' => 'Đổi cài đặt', 'SCORE_OVERRIDE' => 'Sửa điểm', 'ATTEMPT_REGRADE' => 'Chấm lại AI', 'ATTEMPT_DELETE' => 'Xóa bài làm',
        'ADMIN_SEARCH' => 'Tìm kiếm quản trị', 'REPORT_DISMISS' => 'Bỏ qua báo cáo', 'REPORT_REMOVE_CONTENT' => 'Gỡ nội dung bị báo cáo', 'REPORT_WARN_AUTHOR' => 'Cảnh cáo tác giả',
    ];

    public const ROLE_LABEL = ['USER' => 'User', 'CONTRIBUTOR' => 'Contributor', 'MODERATOR' => 'Moderator', 'ADMIN' => 'Admin'];

    public function __construct(private ReportsService $svc, private SecurityEventsService $events, private RateLimitService $rl) {}

    private function period(Request $r, string $default = '30d'): Period
    {
        $d = Input::validate($r->query(), ['range' => 'nullable|in:7d,30d,90d,custom', 'from' => 'nullable|date_format:Y-m-d', 'to' => 'nullable|date_format:Y-m-d']);

        return Period::fromInput($d['range'] ?? null, $d['from'] ?? null, $d['to'] ?? null, $default);
    }

    public function overview(Request $r): JsonResponse
    {
        return response()->json($this->svc->overview($this->user($r)));
    }

    public function system(Request $r): JsonResponse
    {
        return response()->json($this->svc->system($this->period($r)));
    }

    private function contribFilters(Request $r): array
    {
        return Input::validate($r->query(), ['type' => 'nullable|in:EXAM,QUESTION,SAMPLE_ANSWER,POST,COURSE', 'contributor_id' => 'nullable|string|max:26']);
    }

    public function contributions(Request $r): JsonResponse
    {
        $f = $this->contribFilters($r);

        return response()->json($this->svc->contributions($this->period($r), $f['type'] ?? null, $f['contributor_id'] ?? null) + ['contributors' => $this->svc->contributors()]);
    }

    // ───────────── Xuất báo cáo (chỉ Admin, ý 9) ─────────────

    private const SKILL_VI = ['LISTENING' => 'Nghe', 'SPEAKING' => 'Nói', 'READING' => 'Đọc', 'WRITING' => 'Viết', 'ALL' => '4 kĩ năng'];

    private const TYPE_VI = ['EXAM' => 'Đề thi', 'QUESTION' => 'Câu hỏi', 'SAMPLE_ANSWER' => 'Bài mẫu', 'POST' => 'Bài đăng', 'COURSE' => 'Khóa học'];

    private static function kpiRows(array $kpis): array
    {
        $names = ['new_users' => 'Người dùng mới', 'active_users' => 'Người dùng hoạt động', 'attempts' => 'Bài nộp', 'visits' => 'Lượt truy cập', 'ai_graded' => 'Bài chấm bởi AI'];

        return array_map(fn ($k) => [$names[$k], $kpis[$k]['value'], $kpis[$k]['delta_percent'] === null ? '' : $kpis[$k]['delta_percent'].'%'], array_keys($names));
    }

    private static function seriesRows(array $points, array $keys): array
    {
        return array_map(fn ($p) => array_merge([$p['label'], $p['from'], $p['to']], array_map(fn ($k) => $p[$k], $keys)), $points);
    }

    public function export(Request $r, string $report)
    {
        $actor = $this->user($r);
        if ($report === 'overview') {
            $d = $this->svc->overview($actor);
            $file = 'tong-quan.xlsx';
            $sheets = ['Hôm nay' => [['Chỉ số', 'Hôm nay', 'So với hôm qua'], self::kpiRows($d['kpis'])],
                'Bài nộp 8 tuần' => [['Tuần', 'Từ', 'Đến', 'Nghe', 'Đọc', 'Viết', 'Nói'], self::seriesRows($d['series']['points'], ['LISTENING', 'READING', 'WRITING', 'SPEAKING'])]];
            $label = 'Tổng quan (Excel)';
        } elseif ($report === 'system') {
            $p = $this->period($r);
            $d = $this->svc->system($p);
            $file = 'bao-cao-he-thong.xlsx';
            $sheets = ['Tổng quan' => [['Chỉ số', 'Giá trị', 'So với kỳ trước'], self::kpiRows($d['kpis'])],
                'Bài nộp' => [['Cột', 'Từ', 'Đến', 'Nghe', 'Đọc', 'Viết', 'Nói'], self::seriesRows($d['series']['points'], ['LISTENING', 'READING', 'WRITING', 'SPEAKING'])],
                'Top người học' => [['#', 'Người dùng', 'Đã làm', 'Band TB', 'Tỷ lệ hoàn thành (%)'], array_map(fn ($x) => [$x['rank'], $x['user']['name'], $x['attempts'], $x['avg_band'], $x['completion_percent']], $d['top_learners'])],
                'Đề làm nhiều' => [['Đề thi', 'Kỹ năng', 'Lượt làm', 'Band TB'], array_map(fn ($x) => [$x['title'], self::SKILL_VI[$x['skill']] ?? $x['skill'], $x['attempts'], $x['avg_band'] ?? ''], $d['top_exams'])]];
            $label = 'Báo cáo hệ thống (Excel)';
        } elseif ($report === 'contributions') {
            $f = $this->contribFilters($r);
            $d = $this->svc->contributions($this->period($r), $f['type'] ?? null, $f['contributor_id'] ?? null);
            $k = $d['kpis'];
            $file = 'bao-cao-noi-dung-dong-gop.xlsx';
            $sheets = ['Tổng quan' => [['Chỉ số', 'Giá trị'], [['Tổng đã gửi', $k['submitted']], ['Chờ duyệt', $k['pending']], ['Đã duyệt', $k['approved']], ['Từ chối', $k['rejected']],
                ['Tỷ lệ được duyệt (%)', $k['approval_rate'] ?? ''], ['Duyệt trung bình (ngày)', $k['avg_review_days'] ?? '']]],
                'Theo thời gian' => [['Cột', 'Từ', 'Đến', 'Đã duyệt', 'Từ chối', 'Chờ duyệt'], self::seriesRows($d['series']['points'], ['APPROVED', 'REJECTED', 'PENDING'])],
                'Theo loại' => [['Loại', 'Số lượng', '%'], array_map(fn ($x) => [self::TYPE_VI[$x['type']] ?? $x['type'], $x['count'], $x['percent']], $d['by_type'])],
                'Người đóng góp' => [['#', 'Người đóng góp', 'Đã gửi', 'Tỷ lệ được duyệt (%)'], array_map(fn ($x) => [$x['rank'], $x['user']['name'], $x['sent'], $x['approval_rate'] ?? ''], $d['ranking'])]];
            $label = 'Báo cáo nội dung đóng góp (Excel)';
        } elseif ($report === 'audit-logs') {
            $rows = $this->auditQuery($r)->limit(50000)->get();
            $names = $this->names($rows);
            $file = 'nhat-ky-hoat-dong.xlsx';
            $sheets = ['Nhật ký' => [['Thời gian', 'Người thực hiện', 'Vai trò', 'Hành động', 'Đối tượng', 'Kết quả', 'IP'],
                $rows->map(fn ($l) => ($x = $this->logRow($l, $names)) ? [Period::nowLocal()->setTimestamp(strtotime($x['at']))->format('d/m/Y H:i'), $x['actor']['name'] ?? '', self::ROLE_LABEL[$x['role']] ?? '', $x['action_label'], $x['target'], $x['result'] === 'SUCCESS' ? 'Thành công' : 'Thất bại', $x['ip']] : [])->all()]];
            $label = 'Nhật ký hoạt động (Excel)';
        } else {
            throw ApiError::notFound();
        }
        $this->events->audit('EXPORT', $actor['id'], 'report', $report, ['target_label' => $label, 'query' => $r->query()], $this->ip($r));

        return Xlsx::download($file, $sheets);
    }

    // ───────────── Nhật ký hoạt động (chỉ Admin) ─────────────

    private function auditQuery(Request $r)
    {
        $d = Input::validate($r->query(), ['q' => 'nullable|string|max:100', 'range' => 'nullable|in:7d,30d,90d,all', 'actor_id' => 'nullable|string|max:26',
            'action' => 'nullable|string|max:40', 'result' => 'nullable|in:SUCCESS,FAILURE']);
        $q = AuditLog::query()->orderByDesc('created_at')->orderByDesc('id');
        if (($d['range'] ?? '30d') !== 'all') {
            [$f, $t] = Period::fromInput($d['range'] ?? '30d')->db();
            $q->where('created_at', '>=', $f)->where('created_at', '<', $t);
        }
        $q->when($d['actor_id'] ?? null, fn ($b, $x) => $b->where('actor_id', $x))->when($d['result'] ?? null, fn ($b, $x) => $b->where('result', $x));
        if ($a = $d['action'] ?? null) {
            $a === 'REPORT' ? $q->where('action', 'like', 'REPORT\_%') : $q->where('action', $a);
        }
        if ($s = trim($d['q'] ?? '')) {
            $like = '%'.addcslashes($s, '%_\\').'%';
            $q->where(fn ($w) => $w->whereIn('actor_id', User::query()->where('full_name', 'like', $like)->orWhere('display_name', 'like', $like)->select('id'))
                ->orWhere('details', 'like', $like)->orWhereIn('target_id', User::query()->where('full_name', 'like', $like)->select('id')));
        }

        return $q;
    }

    private function names($rows): array
    {
        $ids = $rows->pluck('actor_id')->merge($rows->where('target_type', 'user')->pluck('target_id'))->filter()->unique();

        return User::query()->whereIn('id', $ids)->get(['id', 'full_name', 'display_name'])->mapWithKeys(fn ($u) => [$u->id => $u->display_name ?: $u->full_name])->all();
    }

    /** IP che bớt: IPv4 giữ 2 khối đầu, IPv6 giữ 2 nhóm đầu. */
    public static function maskIp(?string $ip): ?string
    {
        if (! $ip) {
            return null;
        }
        if (str_contains($ip, ':')) {
            return implode(':', array_slice(explode(':', $ip), 0, 2)).':****';
        }
        $p = explode('.', $ip);

        return count($p) === 4 ? "$p[0].$p[1].*.*" : '***';
    }

    private static function browser(?string $ua): ?string
    {
        if (! $ua) {
            return null;
        }
        $b = match (true) {
            str_contains($ua, 'Edg/') => 'Edge', str_contains($ua, 'OPR/') => 'Opera', str_contains($ua, 'Chrome/') => 'Chrome', str_contains($ua, 'Firefox/') => 'Firefox', str_contains($ua, 'Safari/') => 'Safari', default => 'Trình duyệt khác'
        };
        $o = match (true) {
            str_contains($ua, 'Windows') => 'Windows', str_contains($ua, 'Android') => 'Android', str_contains($ua, 'iPhone') || str_contains($ua, 'iPad') => 'iOS', str_contains($ua, 'Mac OS') => 'macOS', str_contains($ua, 'Linux') => 'Linux', default => ''
        };

        return trim("$b · $o", ' ·');
    }

    /** Chữ cho cột "Đối tượng". */
    private function target(AuditLog $l, array $names): string
    {
        $d = (array) ($l->details ?? []);
        if (! empty($d['target_label'])) {
            return (string) $d['target_label'];
        }
        $role = fn ($x) => self::ROLE_LABEL[$x] ?? $x;

        return match ($l->action) {
            'ROLE_CHANGED' => ($names[$l->target_id] ?? 'Người dùng').': '.$role($d['from'] ?? '?').' → '.$role($d['to'] ?? '?'),
            'USER_LOCKED', 'USER_UNLOCKED', 'SESSIONS_REVOKED' => $names[$l->target_id] ?? 'Người dùng',
            'IP_BLOCKED' => 'IP '.($d['cidr'] ?? ''),
            'IP_UNBLOCKED' => 'Bỏ chặn IP',
            'SETTINGS_CHANGED' => 'Cài đặt bảo mật',
            'EXPORT' => $l->target_type === 'users' ? 'Danh sách người dùng (Excel)' : 'Dữ liệu (Excel)',
            default => str_starts_with($l->action, 'REPORT_') ? 'Báo cáo vi phạm · '.$l->target_type : (string) ($l->target_type ?? ''),
        };
    }

    private function logRow(AuditLog $l, array $names, bool $full = false): array
    {
        $d = (array) ($l->details ?? []);
        $row = [
            'id' => $l->id, 'at' => Time::iso($l->created_at),
            'actor' => $l->actor_id ? ['id' => $l->actor_id, 'name' => $names[$l->actor_id] ?? '—'] : null,
            'role' => $l->actor_role, 'action' => $l->action, 'action_label' => self::ACTIONS[$l->action] ?? $l->action,
            'target' => $this->target($l, $names), 'result' => $l->result ?? 'SUCCESS', 'ip' => self::maskIp($l->ip),
        ];
        if ($full) {
            $before = $d['before'] ?? (isset($d['from']) ? ['role' => $d['from']] : null);
            $after = $d['after'] ?? (isset($d['to']) ? ['role' => $d['to']] : null);
            $row += ['browser' => self::browser($l->user_agent), 'before' => $before, 'after' => $after,
                'details' => array_diff_key($d, array_flip(['target_label', 'before', 'after', 'from', 'to']))];
        }

        return $row;
    }

    public function auditLogs(Request $r): JsonResponse
    {
        $page = Input::int($r->query('page'), 1, 1, 100000);
        $size = Input::int($r->query('page_size'), 12, 1, 50);
        $q = $this->auditQuery($r);
        $total = (clone $q)->count();
        $rows = $q->offset(($page - 1) * $size)->limit($size)->get();
        $names = $this->names($rows);
        $actors = User::query()->whereIn('id', AuditLog::query()->whereNotNull('actor_id')->distinct()->pluck('actor_id'))->whereIn('role', ['MODERATOR', 'ADMIN'])->orderBy('full_name')->get(['id', 'full_name', 'display_name']);

        return response()->json([
            'data' => $rows->map(fn ($l) => $this->logRow($l, $names))->all(),
            'meta' => ['page' => $page, 'page_size' => $size, 'total' => $total, 'total_pages' => (int) ceil($total / $size)],
            'filters' => ['actors' => $actors->map(fn ($u) => ['id' => $u->id, 'name' => $u->display_name ?: $u->full_name])->all(),
                'actions' => collect(self::ACTIONS)->reject(fn ($v, $k) => str_starts_with($k, 'REPORT_'))->map(fn ($v, $k) => ['value' => $k, 'label' => $v])->values()->push(['value' => 'REPORT', 'label' => 'Xử lý báo cáo vi phạm'])->all()],
        ]);
    }

    public function auditLog(string $id): JsonResponse
    {
        $l = AuditLog::find($id) ?? throw ApiError::notFound();

        return response()->json($this->logRow($l, $this->names(collect([$l])), true));
    }

    // ───────────── DD13 · Tìm kiếm quản trị ─────────────

    public function search(Request $r): JsonResponse
    {
        $actor = $this->user($r);
        $d = Input::validate($r->query(), ['q' => 'required|string|min:2|max:100'], ['q.min' => 'Nhập ít nhất 2 ký tự']);
        $this->rl->consume("adminsearch:{$actor['id']}", 60, 60);
        $s = trim($d['q']);
        $like = '%'.addcslashes($s, '%_\\').'%';
        $limit = 3;

        $users = User::query()->where(fn ($w) => $w->where('full_name', 'like', $like)->orWhere('display_name', 'like', $like)->orWhere('email', mb_strtolower($s)))
            ->orderByDesc('last_active_at')->limit($limit)->get(['id', 'full_name', 'display_name', 'role', 'created_at', 'last_active_at']);
        $counts = DB::table('attempts')->whereIn('user_id', $users->pluck('id'))->whereNotNull('submitted_at')->whereNull('deleted_at')->select('user_id', DB::raw('count(*) n'))->groupBy('user_id')->pluck('n', 'user_id');

        $scope = ContentService::reviewableRoles($actor['role']);
        $contents = Content::query()->where('title', 'like', $like)->whereNull('revision_of')
            ->where(fn ($w) => $w->whereIn('author_role', $scope)->orWhere('author_id', $actor['id']))
            ->when($actor['role'] !== 'ADMIN', fn ($q) => $q->where(fn ($w) => $w->whereNull('escalated_by')->orWhere('author_id', $actor['id'])))
            ->where('status', '!=', 'DRAFT')->orderByDesc('updated_at')->limit($limit)->get(['id', 'title', 'type', 'status', 'author_id']);
        $owners = User::query()->whereIn('id', $contents->pluck('author_id'))->get(['id', 'full_name', 'display_name'])->keyBy('id');

        $ownerIds = User::query()->where('full_name', 'like', $like)->orWhere('display_name', 'like', $like)->limit(50)->pluck('id');
        $reports = Report::query()->where(fn ($w) => $w->where('target_title', 'like', $like)->orWhereIn('target_owner_id', $ownerIds))
            ->select('target_type', 'target_id', DB::raw('count(*) n'), DB::raw('max(target_title) title'), DB::raw('max(target_owner_id) owner'), DB::raw("max(case when status = 'OPEN' then 1 else 0 end) open"), DB::raw('max(created_at) last_at'))
            ->groupBy('target_type', 'target_id')->orderByDesc('last_at')->limit($limit)->get();
        $reasons = Report::query()->whereIn('target_id', $reports->pluck('target_id'))->select('target_id', 'reason_code', DB::raw('count(*) n'))->groupBy('target_id', 'reason_code')->get()->groupBy('target_id');
        $rOwners = User::query()->whereIn('id', $reports->pluck('owner'))->get(['id', 'full_name', 'display_name'])->keyBy('id');
        $this->events->audit('ADMIN_SEARCH', $actor['id'], 'search', null, ['q' => mb_substr($s, 0, 100)], $this->ip($r));

        $name = fn ($u) => $u ? ($u->display_name ?: $u->full_name) : null;

        return response()->json([
            'USER' => $users->map(fn ($u) => ['id' => $u->id, 'name' => $name($u), 'role' => $u->role, 'attempts' => (int) ($counts[$u->id] ?? 0),
                'created_at' => Time::iso($u->created_at), 'last_active_at' => Time::iso($u->last_active_at)])->all(),
            'CONTENT' => $contents->map(fn ($c) => ['id' => $c->id, 'title' => $c->title, 'type' => $c->type, 'status' => $c->status, 'author' => $name($owners->get($c->author_id))])->all(),
            'REPORT' => $reports->map(fn ($x) => ['target_type' => $x->target_type, 'target_id' => $x->target_id, 'title' => $x->title, 'owner' => $name($rOwners->get($x->owner)),
                'report_count' => (int) $x->n, 'open' => (bool) $x->open, 'main_reason' => ($reasons[$x->target_id] ?? collect())->sortByDesc('n')->first()?->reason_code])->all(),
        ]);
    }
}
