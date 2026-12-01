<?php

namespace App\Services\Analytics;

use App\Models\Attempt;
use App\Models\Content;
use App\Models\Exam;
use App\Models\Report;
use App\Models\User;
use App\Services\Content\ContentService;
use App\Support\Time;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * Báo cáo quản trị (docs/02 mục 8, docs/14 ý 9–13). Định nghĩa KPI (vòng 12):
 * người dùng mới = xác thực email trong kỳ; hoạt động = có ít nhất 1 ngày hoạt động trong kỳ;
 * bài nộp = bài đã nộp trong kỳ; lượt truy cập = phiên truy cập bắt đầu trong kỳ;
 * bài chấm bởi AI = bài nộp trong kỳ có phần Viết hoặc Nói.
 */
class ReportsService
{
    public const SKILLS = ['LISTENING', 'READING', 'WRITING', 'SPEAKING'];

    private static function between($q, string $col, Period $p)
    {
        [$f, $t] = $p->db();

        return $q->where($col, '>=', $f)->where($col, '<', $t);
    }

    /** Điều kiện "bài có phần Viết hoặc Nói" (chấm bằng AI). */
    private static function aiAttempts($q)
    {
        return $q->where(fn ($w) => $w->where('mode', 'FULL_TEST')->orWhereIn('skill', ['WRITING', 'SPEAKING']));
    }

    private function submitted(Period $p)
    {
        return self::between(Attempt::withTrashedAttempts()->whereNotNull('submitted_at')->whereIn('status', ['GRADING', 'GRADED', 'AI_FAILED']), 'submitted_at', $p);
    }

    public function kpis(Period $p): array
    {
        [$f, $t] = $p->db();

        return [
            'new_users' => self::between(User::query()->whereNotNull('email_verified_at'), 'email_verified_at', $p)->count(),
            'active_users' => DB::table('user_activity_days')->where('day', '>=', $p->from->format('Y-m-d'))->where('day', '<', $p->to->format('Y-m-d'))->distinct()->count('user_id'),
            'attempts' => $this->submitted($p)->count(),
            'visits' => DB::table('visits')->where('started_at', '>=', $f)->where('started_at', '<', $t)->count(),
            'ai_graded' => self::aiAttempts($this->submitted($p))->count(),
        ];
    }

    /** KPI kỳ này kèm % so với kỳ trước. */
    public function kpisWithDelta(Period $p): array
    {
        $now = $this->kpis($p);
        $prev = $this->kpis($p->previous());
        $out = [];
        foreach ($now as $k => $v) {
            $out[$k] = ['value' => $v, 'delta_percent' => Period::delta($v, $prev[$k])];
        }

        return $out;
    }

    /** Bài nộp theo cột thời gian, chia theo kỹ năng (bài Full test tính vào cả 4 kỹ năng). */
    public function attemptsSeries(Period $p, array $buckets): array
    {
        $data = array_map(fn ($b) => ['label' => $b['label'], 'from' => $b['start'], 'to' => $b['end']] + array_fill_keys(self::SKILLS, 0), $buckets);
        foreach ($this->submitted($p)->get(['mode', 'skill', 'submitted_at']) as $a) {
            $i = Period::bucketIndex($buckets, $a->submitted_at);
            if ($i === null) {
                continue;
            }
            foreach ($a->mode === 'FULL_TEST' ? self::SKILLS : [$a->skill] as $s) {
                $data[$i][$s]++;
            }
        }

        return $data;
    }

    /** "Chấm bài bằng AI (Nói và Viết)": Hoàn tất / Đang xử lý / Gặp lỗi. */
    public function aiStatus(Period $p): array
    {
        $c = self::aiAttempts($this->submitted($p))->select('status', DB::raw('count(*) n'))->groupBy('status')->pluck('n', 'status');
        $total = (int) $c->sum();
        $pct = fn ($n) => $total ? (int) round($n / $total * 100) : 0;

        return ['total' => $total,
            'done' => ['count' => (int) ($c['GRADED'] ?? 0), 'percent' => $pct($c['GRADED'] ?? 0)],
            'processing' => ['count' => (int) ($c['GRADING'] ?? 0), 'percent' => $pct($c['GRADING'] ?? 0)],
            'failed' => ['count' => (int) ($c['AI_FAILED'] ?? 0), 'percent' => $pct($c['AI_FAILED'] ?? 0)]];
    }

    /**
     * "Top 5 người có thành tích tốt" (ý 11): xếp theo band TB trong kỳ, chỉ người có ≥ 3 bài đã nộp.
     * "Đã làm" = số bài đã nộp; "Tỷ lệ hoàn thành" = bài đã nộp / bài đã bắt đầu trong kỳ.
     */
    public function topLearners(Period $p, int $limit = 5): array
    {
        $rows = Attempt::query()->select('user_id', DB::raw('count(*) n'), DB::raw("avg(case when status = 'GRADED' then band_overall end) b"))
            ->whereIn('status', ['GRADING', 'GRADED', 'AI_FAILED']);
        $rows = self::between($rows, 'submitted_at', $p)->groupBy('user_id')->having('n', '>=', 3)->havingRaw('b is not null')->orderByDesc('b')->orderByDesc('n')->limit($limit)->get();
        $started = self::between(Attempt::query()->whereIn('user_id', $rows->pluck('user_id')), 'started_at', $p)->select('user_id', DB::raw('count(*) n'))->groupBy('user_id')->pluck('n', 'user_id');
        $users = User::query()->whereIn('id', $rows->pluck('user_id'))->get(['id', 'full_name', 'display_name', 'last_active_at'])->keyBy('id');

        return $rows->values()->map(fn ($x, $i) => [
            'rank' => $i + 1, 'user' => ['id' => $x->user_id, 'name' => ($u = $users->get($x->user_id)) ? ($u->display_name ?: $u->full_name) : '—'],
            'attempts' => (int) $x->n, 'avg_band' => round((float) $x->b, 1),
            'completion_percent' => (int) min(100, round($x->n / max($x->n, (int) ($started[$x->user_id] ?? 0)) * 100)),
            'last_active_at' => Time::iso($u?->last_active_at),
        ])->all();
    }

    /** "Đề thi được làm nhiều nhất": Tên · Kỹ năng · Lượt làm · Band TB (trả tối đa 10, giao diện hiện 3 rồi "Xem thêm"). */
    public function topExams(Period $p, int $limit = 10): array
    {
        $rows = self::between(Attempt::withTrashedAttempts()->whereIn('status', ['GRADING', 'GRADED', 'AI_FAILED']), 'submitted_at', $p)
            ->select('exam_id', DB::raw('count(*) n'), DB::raw("avg(case when status = 'GRADED' then band_overall end) b"), DB::raw('count(distinct coalesce(skill, mode)) k'), DB::raw('max(coalesce(skill, mode)) s'))
            ->groupBy('exam_id')->orderByDesc('n')->limit($limit)->get();
        $titles = Exam::query()->whereIn('id', $rows->pluck('exam_id'))->pluck('title', 'id');

        return $rows->map(fn ($x) => ['exam_id' => $x->exam_id, 'title' => $titles[$x->exam_id] ?? '—',
            'skill' => $x->k > 1 || $x->s === 'FULL_TEST' ? 'ALL' : $x->s, 'attempts' => (int) $x->n, 'avg_band' => $x->b === null ? null : round((float) $x->b, 1)])->all();
    }

    /** SCR28 · Báo cáo hệ thống. */
    public function system(Period $p): array
    {
        return [
            'period' => $p->toArray(),
            'kpis' => $this->kpisWithDelta($p),
            'series' => ['unit' => $p->unit(), 'points' => $this->attemptsSeries($p, $p->buckets($p->unit()))],
            'ai' => $this->aiStatus($p),
            'top_learners' => $this->topLearners($p),
            'top_exams' => $this->topExams($p),
        ];
    }

    /** SCR46 · Tổng quan: KPI hôm nay so với hôm qua, 8 tuần gần nhất, việc cần xử lý theo phạm vi quyền. */
    public function overview(array $actor): array
    {
        $today = Period::today();
        $weeks = Period::lastDays(56, '8w');
        $scope = ContentService::reviewableRoles($actor['role']);
        $pending = Content::query()->where('status', 'PENDING')->whereIn('author_role', $scope)->where('author_id', '!=', $actor['id'])
            ->when($actor['role'] !== 'ADMIN', fn ($q) => $q->whereNull('escalated_by'))->count();

        return [
            'kpis' => $this->kpisWithDelta($today),
            'series' => ['unit' => 'week', 'points' => $this->attemptsSeries($weeks, $weeks->buckets('week'))],
            'ai' => $this->aiStatus($today),
            'top_learners' => $this->topLearners(Period::lastDays(30, '30d')),
            'todo' => [
                'pending_reviews' => $pending,
                'open_reports' => Report::query()->where('status', 'OPEN')->distinct()->count(DB::raw('concat(target_type, target_id)')),
                'ai_failed' => Attempt::query()->where('status', 'AI_FAILED')->count(),
            ],
        ];
    }

    // ───────────── SCR26 · Thống kê nội dung đóng góp ─────────────

    private function contents(Period $p, ?string $type, ?string $contributor)
    {
        return self::between(Content::query()->whereNotNull('submitted_at')->whereNull('revision_of'), 'submitted_at', $p)
            ->when($type, fn ($q, $t) => $q->where('type', $t))->when($contributor, fn ($q, $c) => $q->where('author_id', $c));
    }

    /**
     * Tổng đã gửi = nội dung gửi duyệt trong kỳ; Chờ duyệt / Đã duyệt / Từ chối = trạng thái hiện tại của chúng
     * (đã duyệt gồm cả nội dung sau đó bị gỡ); Tỷ lệ được duyệt = duyệt / (duyệt + từ chối); Duyệt trung bình = thời gian từ lúc gửi đến lúc có quyết định.
     */
    public function contributions(Period $p, ?string $type, ?string $contributor): array
    {
        $rows = $this->contents($p, $type, $contributor)->get(['id', 'type', 'author_id', 'status', 'submitted_at', 'reviewed_at']);
        $approved = fn ($x) => in_array($x->status, ['APPROVED', 'REMOVED'], true) && $x->reviewed_at;
        $nA = $rows->filter($approved)->count();
        $nR = $rows->where('status', 'REJECTED')->count();
        $reviewed = $rows->filter(fn ($x) => $x->reviewed_at && $x->reviewed_at >= $x->submitted_at && ($approved($x) || $x->status === 'REJECTED'));
        $avgDays = $reviewed->isEmpty() ? null : round($reviewed->avg(fn ($x) => ($x->reviewed_at->getTimestamp() - $x->submitted_at->getTimestamp()) / 86400), 1);

        $buckets = $p->buckets($p->unit());
        $series = array_map(fn ($b) => ['label' => $b['label'], 'from' => $b['start'], 'to' => $b['end'], 'APPROVED' => 0, 'REJECTED' => 0, 'PENDING' => 0], $buckets);
        foreach ($rows as $x) {
            $i = Period::bucketIndex($buckets, $x->submitted_at);
            $k = $approved($x) ? 'APPROVED' : ($x->status === 'REJECTED' ? 'REJECTED' : ($x->status === 'PENDING' ? 'PENDING' : null));
            if ($i !== null && $k) {
                $series[$i][$k]++;
            }
        }

        $byType = $rows->groupBy('type')->map->count()->sortDesc();
        $total = $rows->count();
        $ranking = $rows->groupBy('author_id')->map(fn ($g, $id) => ['id' => $id, 'sent' => $g->count(),
            'rate' => ($d = $g->filter($approved)->count() + $g->where('status', 'REJECTED')->count()) ? (int) round($g->filter($approved)->count() / $d * 100) : null])
            ->sortByDesc('sent')->take(5)->values();
        $users = User::query()->whereIn('id', $ranking->pluck('id'))->get(['id', 'full_name', 'display_name', 'last_active_at'])->keyBy('id');
        $oldest = Content::query()->where('status', 'PENDING')->whereNull('revision_of')->when($type, fn ($q, $t) => $q->where('type', $t))
            ->when($contributor, fn ($q, $c) => $q->where('author_id', $c))->orderBy('submitted_at')->limit(3)->get(['id', 'title', 'type', 'submitted_at']);
        $now = Time::now();

        return [
            'period' => $p->toArray(),
            'kpis' => ['submitted' => $total, 'pending' => $rows->where('status', 'PENDING')->count(), 'approved' => $nA, 'rejected' => $nR,
                'approval_rate' => $nA + $nR ? (int) round($nA / ($nA + $nR) * 100) : null, 'avg_review_days' => $avgDays],
            'series' => ['unit' => $p->unit(), 'points' => $series],
            'by_type' => $byType->map(fn ($n, $t) => ['type' => $t, 'count' => $n, 'percent' => $total ? (int) round($n / $total * 100) : 0])->values()->all(),
            'ranking' => $ranking->map(fn ($x, $i) => ['rank' => $i + 1, 'user' => ['id' => $x['id'], 'name' => ($u = $users->get($x['id'])) ? ($u->display_name ?: $u->full_name) : '—'],
                'sent' => $x['sent'], 'approval_rate' => $x['rate'], 'last_active_at' => Time::iso($u?->last_active_at)])->all(),
            'oldest_pending' => $oldest->map(fn ($c) => ['id' => $c->id, 'title' => $c->title, 'type' => $c->type,
                'waiting_days' => (int) floor(($now->getTimestamp() - CarbonImmutable::parse($c->submitted_at)->getTimestamp()) / 86400)])->all(),
        ];
    }

    /** Danh sách người đóng góp cho ô lọc "Người đóng góp". */
    public function contributors(): array
    {
        $ids = Content::query()->whereNotNull('submitted_at')->distinct()->pluck('author_id');

        return User::query()->whereIn('id', $ids)->orderBy('full_name')->get(['id', 'full_name', 'display_name'])->map(fn ($u) => ['id' => $u->id, 'name' => $u->display_name ?: $u->full_name])->all();
    }
}
