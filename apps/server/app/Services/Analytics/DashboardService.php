<?php

namespace App\Services\Analytics;

use App\Models\AiJob;
use App\Models\Attempt;
use App\Models\Exam;
use App\Models\LearningGoal;
use App\Models\SkillResult;
use App\Services\Exams\ResultsService;
use App\Support\Time;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * SCR24 · Dashboard tiến độ (docs/14 ý 1–6, chủ dự án duyệt vòng 24).
 * - Ô "Thời gian" (range) áp cho 3 thẻ số liệu, kết quả theo kỹ năng và phân tích; "so với kỳ trước" = kỳ liền trước cùng độ dài.
 * - Nút 7/30/90 ngày (chart_range) chỉ áp cho biểu đồ.
 * - Ô "Lọc theo" (skill) chỉ lọc 3 thẻ số liệu và biểu đồ.
 */
class DashboardService
{
    public const SKILLS = ['LISTENING', 'READING', 'WRITING', 'SPEAKING'];

    public const SKILL_EN = ['LISTENING' => 'Listening', 'READING' => 'Reading', 'WRITING' => 'Writing', 'SPEAKING' => 'Speaking'];

    public const TYPE_LABELS = [
        'MCQ_SINGLE' => 'Multiple Choice', 'MCQ_MULTI' => 'Multiple Choice (nhiều đáp án)', 'TFNG' => 'True / False / Not Given', 'YNNG' => 'Yes / No / Not Given',
        'MATCHING' => 'Matching', 'MATCHING_HEADINGS' => 'Matching Headings', 'FORM_COMPLETION' => 'Form Completion', 'SENTENCE_COMPLETION' => 'Sentence Completion',
        'SHORT_ANSWER' => 'Short Answer', 'LABELLING' => 'Labelling',
    ];

    public function __construct(private ResultsService $results) {}

    /** Bài đã nộp của người dùng trong kỳ (kèm band theo bộ lọc kỹ năng). */
    private function attempts(string $userId, Period $p, string $skill): Collection
    {
        [$f, $t] = $p->db();
        $rows = Attempt::query()->where('user_id', $userId)->whereIn('status', ['GRADING', 'GRADED', 'AI_FAILED'])
            ->where('submitted_at', '>=', $f)->where('submitted_at', '<', $t)
            ->when($skill !== 'ALL', fn ($q) => $q->where(fn ($w) => $w->where('skill', $skill)->orWhere('mode', 'FULL_TEST')))
            ->get(['id', 'mode', 'skill', 'status', 'submitted_at', 'band_overall']);
        if ($skill === 'ALL') {
            return $rows->map(fn ($a) => ['at' => $a->submitted_at, 'band' => $a->status === 'GRADED' ? $a->band_overall : null]);
        }
        $bands = SkillResult::query()->whereIn('attempt_id', $rows->pluck('id'))->where('skill', $skill)->whereNotNull('band')->pluck('band', 'attempt_id');

        // Bài Full test chưa có điểm kỹ năng này (đang chấm) vẫn tính là "đã làm".
        return $rows->map(fn ($a) => ['at' => $a->submitted_at, 'band' => isset($bands[$a->id]) ? (float) $bands[$a->id] : null]);
    }

    private static function avg(Collection $bands): ?float
    {
        $b = $bands->filter(fn ($x) => $x !== null);

        return $b->isEmpty() ? null : round($b->avg(), 1);
    }

    private static function diff(?float $a, ?float $b): ?float
    {
        return $a !== null && $b !== null ? round($a - $b, 1) : null;
    }

    public function build(string $userId, string $skill, Period $p, Period $chart): array
    {
        $everDone = Attempt::query()->where('user_id', $userId)->whereIn('status', ['GRADING', 'GRADED', 'AI_FAILED'])->exists();
        $cur = $this->attempts($userId, $p, $skill);
        $prev = $this->attempts($userId, $p->previous(), $skill);
        $bands = $cur->pluck('band');
        $prevBands = $prev->pluck('band');
        $best = $bands->filter(fn ($x) => $x !== null)->max();
        $prevBest = $prevBands->filter(fn ($x) => $x !== null)->max();

        $summary = [
            'total_attempts' => $cur->count(), 'total_delta' => $cur->count() - $prev->count(),
            'avg_band' => self::avg($bands), 'avg_delta' => self::diff(self::avg($bands), self::avg($prevBands)),
            'best_band' => $best === null ? null : (float) $best, 'best_delta' => self::diff($best === null ? null : (float) $best, $prevBest === null ? null : (float) $prevBest),
        ];

        // Biểu đồ: 7 ngày → T2…CN, 30 ngày → dd/mm theo ngày, 90 ngày → theo tuần (nhãn ngày đầu tuần).
        $buckets = $chart->key === '90d' ? $chart->buckets('week', 'date') : $chart->buckets('day', $chart->key === '7d' ? 'weekday' : 'date');
        $series = array_fill(0, count($buckets), []);
        foreach ($this->attempts($userId, $chart, $skill) as $x) {
            $i = Period::bucketIndex($buckets, $x['at']);
            if ($i !== null && $x['band'] !== null) {
                $series[$i][] = $x['band'];
            }
        }
        $progress = array_map(fn ($b, $v) => ['label' => $b['label'], 'from' => $b['start'], 'to' => $b['end'], 'band' => $v ? round(array_sum($v) / count($v), 1) : null], $buckets, $series);

        $bySkill = $this->bySkill($userId, $p);

        return [
            'has_data' => $everDone,
            'period' => $p->toArray(),
            'skill' => $skill,
            'summary' => $summary,
            'progress' => ['range' => $chart->key, 'points' => $progress],
            'by_skill' => $bySkill,
            'analysis' => $this->analysis($userId, $p, $bySkill),
            'goal' => $this->goal($userId),
            'recommendation' => $everDone ? $this->recommendation($userId, $bySkill) : null,
        ];
    }

    /**
     * SCR44 · Trang chủ: dùng lại đúng hai khối đã duyệt của SCR24 ("Mục tiêu của bạn", "Gợi ý luyện tập"),
     * kỹ năng yếu nhất tính trên 30 ngày gần nhất như mặc định của SCR24.
     */
    public function home(string $userId): array
    {
        $everDone = Attempt::query()->where('user_id', $userId)->whereIn('status', ['GRADING', 'GRADED', 'AI_FAILED'])->exists();

        return ['goal' => $this->goal($userId), 'recommendation' => $everDone ? $this->recommendation($userId, $this->bySkill($userId, Period::lastDays(30))) : null];
    }

    /** Band trung bình từng kỹ năng trong kỳ (luôn đủ 4 kỹ năng) và Overall. */
    private function bySkill(string $userId, Period $p): array
    {
        [$f, $t] = $p->db();
        $ids = Attempt::query()->where('user_id', $userId)->where('submitted_at', '>=', $f)->where('submitted_at', '<', $t)->whereIn('status', ['GRADING', 'GRADED', 'AI_FAILED'])->pluck('id');
        $avg = SkillResult::query()->whereIn('attempt_id', $ids)->whereNotNull('band')->select('skill', DB::raw('avg(band) b'))->groupBy('skill')->pluck('b', 'skill');
        $out = [];
        foreach (self::SKILLS as $s) {
            $out[$s] = isset($avg[$s]) ? round((float) $avg[$s], 1) : null;
        }
        $overall = Attempt::query()->whereIn('id', $ids)->where('status', 'GRADED')->avg('band_overall');
        $out['OVERALL'] = $overall === null ? null : round((float) $overall, 1);

        return $out;
    }

    /**
     * Điểm mạnh: kỹ năng có band ≥ Overall. Cần cải thiện: các kỹ năng còn lại, kèm gợi ý:
     * Viết/Nói → tối đa 3 gợi ý luyện tập của lần chấm AI gần nhất; Nghe/Đọc → dạng câu sai nhiều nhất.
     */
    private function analysis(string $userId, Period $p, array $bySkill): array
    {
        $overall = $bySkill['OVERALL'] ?? null;
        $have = array_filter(array_intersect_key($bySkill, array_flip(self::SKILLS)), fn ($v) => $v !== null);
        if (! $have) {
            return ['overall' => $overall, 'strengths' => [], 'improvements' => []];
        }
        $ref = $overall ?? round(array_sum($have) / count($have), 1);
        $strengths = [];
        $improve = [];
        foreach ($have as $s => $b) {
            if ($b >= $ref) {
                $strengths[] = $s;
            } else {
                $improve[] = ['skill' => $s, 'tips' => $this->tips($userId, $p, $s)];
            }
        }

        return ['overall' => $ref, 'strengths' => $strengths, 'improvements' => $improve];
    }

    private function tips(string $userId, Period $p, string $skill): array
    {
        [$f, $t] = $p->db();
        $attempts = Attempt::query()->where('user_id', $userId)->where('submitted_at', '>=', $f)->where('submitted_at', '<', $t)
            ->where(fn ($w) => $w->where('skill', $skill)->orWhere('mode', 'FULL_TEST'))->orderByDesc('submitted_at');
        if ($skill === 'WRITING' || $skill === 'SPEAKING') {
            foreach ($attempts->limit(10)->pluck('id') as $id) {
                $out = AiJob::query()->where('attempt_id', $id)->where('type', $skill === 'WRITING' ? 'AI_GRADE_WRITING' : 'AI_GRADE_SPEAKING')->where('status', 'DONE')->pluck('output');
                $tips = $out->flatMap(fn ($o) => (array) ($o['suggestions'] ?? []))->filter(fn ($x) => is_string($x) && trim($x) !== '')->unique()->take(3)->values()->all();
                if ($tips) {
                    return $tips;
                }
            }

            return [];
        }
        $wrong = DB::table('attempt_answers as a')->join('questions as q', 'q.id', '=', 'a.question_id')->join('question_groups as g', 'g.id', '=', 'q.group_id')
            ->join('exam_parts as p', 'p.id', '=', 'g.part_id')->join('exam_sections as s', 's.id', '=', 'p.section_id')
            ->whereIn('a.attempt_id', $attempts->pluck('id'))->where('s.skill', $skill)
            ->select('g.type', DB::raw('sum(case when a.correct = 0 then 1 else 0 end) w'), DB::raw('count(*) n'))->groupBy('g.type')->get()
            ->filter(fn ($x) => $x->w > 0 && isset(self::TYPE_LABELS[$x->type]))->sortByDesc(fn ($x) => $x->w / max(1, $x->n))->take(2);

        return $wrong->map(fn ($x) => 'Luyện dạng '.self::TYPE_LABELS[$x->type])->values()->all();
    }

    /**
     * "Mục tiêu của bạn": % = (band TB 30 ngày − band bài đầu tiên) / (band mục tiêu − band bài đầu tiên), giới hạn 0–100
     * (công thức trong docs/02 mục 5.3, chủ dự án đồng ý vòng 24).
     */
    private function goal(string $userId): ?array
    {
        $g = LearningGoal::find($userId);
        if (! $g) {
            return null;
        }
        $target = (float) rtrim($g->target_band, '+');
        $first = Attempt::query()->where('user_id', $userId)->where('status', 'GRADED')->orderBy('submitted_at')->value('band_overall');
        [$f, $t] = Period::lastDays(30)->db();
        $avg30 = Attempt::query()->where('user_id', $userId)->where('status', 'GRADED')->where('submitted_at', '>=', $f)->where('submitted_at', '<', $t)->avg('band_overall');
        $pct = null;
        if ($first !== null && $avg30 !== null) {
            $first = (float) $first;
            $avg30 = (float) $avg30;
            $pct = $target <= $first ? ($avg30 >= $target ? 100 : 0) : (int) round(max(0, min(100, ($avg30 - $first) / ($target - $first) * 100)));
        }

        return ['target_band' => $g->target_band, 'progress_percent' => $pct];
    }

    /** "Gợi ý luyện tập": 1 đề của kỹ năng yếu nhất mà người học chưa làm. */
    private function recommendation(string $userId, array $bySkill): ?array
    {
        $have = array_filter(array_intersect_key($bySkill, array_flip(self::SKILLS)), fn ($v) => $v !== null);
        asort($have);
        $order = array_keys($have);
        $prio = (array) (LearningGoal::find($userId)?->priority_skills ?? []);
        $order = array_values(array_unique(array_merge($order, $prio, self::SKILLS)));
        $done = Attempt::withTrashedAttempts()->where('user_id', $userId)->distinct()->pluck('exam_id');
        foreach ($order as $skill) {
            $exam = Exam::query()->where('status', 'PUBLISHED')->where('published_at', '<=', Time::db())->whereNotIn('id', $done)
                ->whereExists(fn ($q) => $q->from('exam_sections')->whereColumn('exam_sections.exam_id', 'exams.id')->where('skill', $skill))
                ->orderByDesc('published_at')->first();
            if ($exam) {
                $part = DB::table('exam_parts as p')->join('exam_sections as s', 's.id', '=', 'p.section_id')->where('s.exam_id', $exam->id)->where('s.skill', $skill)->orderBy('p.order')->value('p.title');
                $sum = $this->results->examSummary($exam);

                return ['exam_id' => $exam->id, 'skill' => $skill, 'title' => 'Luyện tập '.self::SKILL_EN[$skill].($part ? ' - '.$part : ''), 'topic' => $exam->title, 'cover_url' => $sum['cover_url']];
            }
        }

        return null;
    }
}
