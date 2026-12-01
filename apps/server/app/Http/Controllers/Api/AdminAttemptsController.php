<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AiJob;
use App\Models\Attempt;
use App\Models\Exam;
use App\Models\User;
use App\Services\Analytics\Period;
use App\Services\Exams\AdminAttemptsService;
use App\Services\Exams\ResultsService;
use App\Services\SecurityEventsService;
use App\Support\Input;
use App\Support\Time;
use App\Support\Xlsx;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

/** SCR27 · Quản lý bài thi đã nộp (docs/02 mục 5.4, docs/14 ý 7–9). */
class AdminAttemptsController extends Controller
{
    public const FORMS = ['WEB' => 'Làm trên web', 'OCR' => 'Ảnh bài viết tay (OCR)', 'AUDIO' => 'Ghi âm'];

    public function __construct(private AdminAttemptsService $svc, private ResultsService $results, private SecurityEventsService $events) {}

    private function input(Request $r): array
    {
        return Input::validate($r->query(), [
            'q' => 'nullable|string|max:100',
            'skill' => 'nullable|in:ALL,LISTENING,READING,WRITING,SPEAKING,FULL_TEST',
            'form' => 'nullable|in:ALL,WEB,OCR,AUDIO',
            'range' => 'nullable|in:7d,30d,90d,all',
            'status' => 'nullable|in:ALL,GRADED,GRADING,AI_FAILED',
        ]);
    }

    /** Bộ lọc chung (không gồm trạng thái — để đếm các tab). */
    private function filtered(array $d): Builder
    {
        $ocr = fn ($q) => $q->from('writing_answers')->whereColumn('writing_answers.attempt_id', 'attempts.id')->where('handwriting_upload_ids', '!=', '[]');
        $q = Attempt::query()->whereNotNull('submitted_at')->whereIn('status', ['GRADING', 'GRADED', 'AI_FAILED']);
        if (($d['range'] ?? '30d') !== 'all') {
            [$f, $t] = Period::fromInput($d['range'] ?? '30d')->db();
            $q->where('submitted_at', '>=', $f)->where('submitted_at', '<', $t);
        }
        $skill = $d['skill'] ?? 'ALL';
        if ($skill === 'FULL_TEST') {
            $q->where('mode', 'FULL_TEST');
        } elseif ($skill !== 'ALL') {
            $q->where('skill', $skill)->where('mode', '!=', 'FULL_TEST');
        }
        match ($d['form'] ?? 'ALL') {
            'OCR' => $q->whereExists($ocr),
            'AUDIO' => $q->where('skill', 'SPEAKING')->whereNotExists($ocr),
            'WEB' => $q->where(fn ($w) => $w->whereNull('skill')->orWhere('skill', '!=', 'SPEAKING'))->whereNotExists($ocr),
            default => null,
        };
        $s = trim($d['q'] ?? '');
        if ($s !== '') {
            $like = '%'.addcslashes($s, '%_\\').'%';
            $q->where(function ($w) use ($s, $like) {
                if (preg_match('/^(?:B-?)?(\d{3,})$/i', $s, $m)) {
                    $w->orWhere('seq', (int) $m[1]);
                }
                $w->orWhereIn('user_id', User::query()->where('full_name', 'like', $like)->orWhere('display_name', 'like', $like)->orWhere('email', mb_strtolower($s))->select('id'))
                    ->orWhereIn('exam_id', Exam::query()->where('title', 'like', $like)->select('id'));
            });
        }

        return $q;
    }

    /** @return array<string, string> attempt_id → WEB|OCR|AUDIO */
    private function forms($rows): array
    {
        $ocr = DB::table('writing_answers')->whereIn('attempt_id', $rows->pluck('id'))->where('handwriting_upload_ids', '!=', '[]')->pluck('attempt_id')->flip();
        $out = [];
        foreach ($rows as $a) {
            $out[$a->id] = isset($ocr[$a->id]) ? 'OCR' : ($a->skill === 'SPEAKING' ? 'AUDIO' : 'WEB');
        }

        return $out;
    }

    private function rows($rows): array
    {
        $users = User::query()->whereIn('id', $rows->pluck('user_id'))->get(['id', 'full_name', 'display_name', 'email'])->keyBy('id');
        $exams = Exam::query()->whereIn('id', $rows->pluck('exam_id'))->pluck('title', 'id');
        $forms = $this->forms($rows);

        return $rows->map(fn (Attempt $a) => [
            'id' => $a->id, 'code' => AdminAttemptsService::code($a),
            'user' => ($u = $users->get($a->user_id)) ? ['id' => $u->id, 'name' => $u->display_name ?: $u->full_name] : null,
            'exam' => ['id' => $a->exam_id, 'title' => $exams[$a->exam_id] ?? '—'],
            'mode' => $a->mode, 'skill' => $a->mode === 'FULL_TEST' ? null : $a->skill,
            'submitted_at' => Time::iso($a->submitted_at), 'form' => $forms[$a->id], 'status' => $a->status, 'band' => $a->band_overall,
            'can_regrade' => in_array($a->status, ['GRADED', 'AI_FAILED'], true) && AdminAttemptsService::aiSkills($a) !== [],
            'ai_skills' => AdminAttemptsService::aiSkills($a),
        ])->all();
    }

    public function index(Request $r): JsonResponse
    {
        $d = $this->input($r);
        $page = Input::int($r->query('page'), 1, 1, 100000);
        $size = Input::int($r->query('page_size'), 11, 1, 50);
        $counts = $this->filtered($d)->select('status', DB::raw('count(*) n'))->groupBy('status')->pluck('n', 'status');
        $q = $this->filtered($d)->when(($d['status'] ?? 'ALL') !== 'ALL', fn ($b) => $b->where('status', $d['status']));
        $total = (clone $q)->count();
        $rows = $q->orderByDesc('submitted_at')->orderByDesc('seq')->offset(($page - 1) * $size)->limit($size)->get();

        return response()->json([
            'data' => $this->rows($rows),
            'meta' => ['page' => $page, 'page_size' => $size, 'total' => $total, 'total_pages' => (int) ceil($total / $size),
                'counts' => ['ALL' => (int) $counts->sum(), 'GRADED' => (int) ($counts['GRADED'] ?? 0), 'GRADING' => (int) ($counts['GRADING'] ?? 0), 'AI_FAILED' => (int) ($counts['AI_FAILED'] ?? 0)]],
        ]);
    }

    /** "Xem": kết quả như người học thấy, kèm người làm, mã bài và nhật ký job AI. */
    public function show(string $id): JsonResponse
    {
        $a = $this->svc->find($id);
        $u = User::find($a->user_id);
        $jobs = AiJob::query()->where('attempt_id', $a->id)->orderBy('created_at')->get(['id', 'type', 'status', 'tries', 'error', 'model_version', 'created_at', 'finished_at']);

        return response()->json($this->results->result($a) + [
            'code' => AdminAttemptsService::code($a), 'form' => $this->forms(collect([$a]))[$a->id],
            'user' => $u ? ['id' => $u->id, 'name' => $u->display_name ?: $u->full_name, 'email' => $u->email, 'user_code' => $u->user_code] : null,
            'ai_skills' => AdminAttemptsService::aiSkills($a),
            'ai_jobs' => $jobs->map(fn ($j) => ['type' => $j->type, 'status' => $j->status, 'tries' => $j->tries, 'error' => $j->error, 'model' => $j->model_version, 'created_at' => Time::iso($j->created_at), 'finished_at' => Time::iso($j->finished_at)]),
        ]);
    }

    public function regrade(Request $r, string $id): JsonResponse
    {
        $a = $this->svc->regrade($this->svc->find($id), $this->user($r), $this->ip($r));

        return response()->json(['id' => $a->id, 'status' => $a->status]);
    }

    public function scores(Request $r, string $id): JsonResponse
    {
        $bands = 'in:0,0.5,1,1.5,2,2.5,3,3.5,4,4.5,5,5.5,6,6.5,7,7.5,8,8.5,9';
        $d = Input::validate($r->all(), [
            'skill' => 'required|in:WRITING,SPEAKING',
            'band' => "required|numeric|$bands",
            'criteria' => 'nullable|array',
            'criteria.*' => "numeric|$bands",
            'comment' => 'nullable|string|max:1000',
            'reason' => 'required|string|min:5|max:500',
        ], ['band.in' => 'Band phải từ 0 đến 9, bước 0.5', 'reason.required' => 'Vui lòng nhập lý do', 'reason.min' => 'Lý do tối thiểu 5 ký tự']);
        // Cùng khóa tiêu chí với kết quả chấm AI: {khóa: {band, comment}}.
        $keys = $d['skill'] === 'WRITING' ? ['task', 'coherence', 'lexical', 'grammar'] : ['fluency', 'lexical', 'grammar', 'pronunciation'];
        if (isset($d['criteria'])) {
            $d['criteria'] = array_map(fn ($v) => ['band' => (float) $v, 'comment' => null], array_intersect_key($d['criteria'], array_flip($keys)));
        }
        $d['band'] = (float) $d['band'];
        $a = $this->svc->override($this->svc->find($id), $d, $this->user($r), $this->ip($r));

        return response()->json(['id' => $a->id, 'status' => $a->status, 'band' => $a->band_overall]);
    }

    public function destroy(Request $r, string $id): Response
    {
        $this->svc->delete($this->svc->find($id), $this->user($r), $this->ip($r));

        return response()->noContent();
    }

    /** "Xuất báo cáo" (chỉ Admin): đúng dữ liệu đang lọc. */
    public function export(Request $r)
    {
        $d = $this->input($r);
        $q = $this->filtered($d)->when(($d['status'] ?? 'ALL') !== 'ALL', fn ($b) => $b->where('status', $d['status']));
        $rows = $this->rows($q->orderByDesc('submitted_at')->limit(50000)->get());
        $status = ['GRADED' => 'Đã chấm', 'GRADING' => 'Đang xử lý', 'AI_FAILED' => 'Lỗi chấm AI'];
        $skill = ['LISTENING' => 'Nghe', 'READING' => 'Đọc', 'WRITING' => 'Viết', 'SPEAKING' => 'Nói'];
        $this->events->audit('EXPORT', $this->user($r)['id'], 'report', 'attempts', ['target_label' => 'Bài thi đã nộp (Excel)', 'count' => count($rows), 'filters' => $d], $this->ip($r));

        return Xlsx::download('bai-thi-da-nop.xlsx', ['Bài thi đã nộp' => [
            ['Mã bài', 'Người dùng', 'Đề thi', 'Kỹ năng', 'Nộp lúc', 'Hình thức', 'Trạng thái', 'Band'],
            array_map(fn ($x) => [$x['code'], $x['user']['name'] ?? '', $x['exam']['title'], $x['skill'] ? $skill[$x['skill']] : '4 kĩ năng',
                Period::nowLocal()->setTimestamp(strtotime($x['submitted_at']))->format('d/m/Y H:i'), self::FORMS[$x['form']], $status[$x['status']], $x['band'] ?? ''], $rows),
        ]]);
    }
}
