<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Content;
use App\Services\Content\ContentService;
use App\Support\ApiError;
use App\Support\Input;
use App\Support\Time;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

/** Contributor: "Đóng góp của tôi", SCR29 Thêm, SCR30 Sửa, SCR31 Xóa, MD13 Rút về nháp (docs/02 mục 6.2). */
class ContributionsController extends Controller
{
    public function __construct(private ContentService $svc) {}

    private const BODY_RULES = [
        'title' => 'string|min:1|max:120',
        'skills' => 'array|max:4',
        'skills.*' => 'in:LISTENING,READING,WRITING,SPEAKING|distinct',
        'description' => 'nullable|string|max:2000',
        'body' => 'nullable|string|max:50000',
        'attachment_upload_ids' => 'nullable|array|max:10',
        'attachment_upload_ids.*' => 'string|max:26',
        'reviewer_notes' => 'nullable|string|max:10000',
        'structured_content' => 'nullable|array',
        'copyright_confirmed' => 'nullable|boolean',
    ];

    private const MSG = ['title.required' => 'Vui lòng nhập tiêu đề', 'title.max' => 'Tiêu đề tối đa 120 ký tự', 'type.required' => 'Vui lòng chọn loại tài liệu', 'skills.required' => 'Vui lòng chọn kỹ năng', 'skills.min' => 'Vui lòng chọn kỹ năng'];

    public function index(Request $r): JsonResponse
    {
        $d = Input::validate($r->query(), [
            'q' => 'nullable|string|max:100', 'status' => 'nullable|in:DRAFT,PENDING,APPROVED,REJECTED,REMOVED',
            'type' => 'nullable|in:'.implode(',', ContentService::TYPES), 'sort' => 'nullable|in:updated_desc,updated_asc,title_asc',
        ]);
        $page = Input::int($r->query('page'), 1, 1, 100000);
        $size = Input::int($r->query('page_size'), 7, 1, 50);
        $uid = $this->user($r)['id'];
        // "Đóng góp của tôi" chỉ hiện nội dung của chính người gọi (Q2). Bản sửa hiển thị như một dòng riêng.
        $base = fn () => Content::query()->where('author_id', $uid);
        $q = $base()
            ->when($d['status'] ?? null, fn ($b, $s) => $b->where('status', $s))
            ->when($d['type'] ?? null, fn ($b, $t) => $b->where('type', $t))
            ->when(trim($d['q'] ?? ''), fn ($b, $s) => $b->where('title', 'like', '%'.addcslashes($s, '%_\\').'%'));
        $q = match ($d['sort'] ?? 'updated_desc') { 'updated_asc' => $q->orderBy('updated_at'), 'title_asc' => $q->orderBy('title'), default => $q->orderByDesc('updated_at') };
        $total = (clone $q)->count();
        $rows = $q->offset(($page - 1) * $size)->limit($size)->get();
        $counts = $base()->select('status', DB::raw('count(*) n'))->groupBy('status')->pluck('n', 'status');
        $all = array_sum($counts->all());
        $approved = (int) ($counts['APPROVED'] ?? 0);
        $rejected = (int) ($counts['REJECTED'] ?? 0);
        $latest = $base()->where('status', 'REJECTED')->orderByDesc('reviewed_at')->first();
        $users = ContentService::users(array_merge($rows->pluck('author_id')->all(), [$latest?->reviewed_by]));

        return response()->json([
            'data' => $rows->map(fn ($c) => $this->svc->row($c, $users)),
            'meta' => [
                'page' => $page, 'page_size' => $size, 'total' => $total, 'total_pages' => (int) ceil($total / $size),
                'counts' => ['ALL' => $all, 'DRAFT' => (int) ($counts['DRAFT'] ?? 0), 'PENDING' => (int) ($counts['PENDING'] ?? 0), 'APPROVED' => $approved, 'REJECTED' => $rejected, 'REMOVED' => (int) ($counts['REMOVED'] ?? 0)],
                'approval_rate' => $approved + $rejected ? (int) round($approved / ($approved + $rejected) * 100) : null,
                'usage_total' => (int) $base()->sum('usage_count'),
                'latest_rejection' => $latest ? ['id' => $latest->id, 'title' => $latest->title, 'type' => $latest->type, 'comment' => $latest->reject_comment, 'reason_code' => $latest->reject_reason_code,
                    'reviewer' => isset($users[$latest->reviewed_by]) ? ($users[$latest->reviewed_by]->display_name ?? $users[$latest->reviewed_by]->full_name) : null, 'at' => Time::iso($latest->reviewed_at)] : null,
            ],
        ]);
    }

    public function store(Request $r): JsonResponse
    {
        $rules = array_map(fn ($v) => $v, self::BODY_RULES);
        $rules['title'] = 'required|'.$rules['title'];
        $rules['type'] = 'required|in:'.implode(',', array_diff(ContentService::TYPES, ['COURSE']));
        $rules['skills'] = 'present|'.$rules['skills'];
        $d = Input::validate($r->all(), $rules, self::MSG);
        if (in_array($d['type'], ['EXAM', 'QUESTION', 'SAMPLE_ANSWER'], true) && empty($d['skills'])) {
            throw ApiError::validation(['skills' => 'Vui lòng chọn kỹ năng']);
        }
        $c = $this->svc->create($this->user($r), $d);

        return response()->json($this->svc->detail($c, false), 201, ['ETag' => (string) $c->version]);
    }

    public function show(Request $r, string $id): JsonResponse
    {
        $c = $this->svc->find($id, $this->user($r));

        return response()->json($this->svc->detail($c, false), 200, ['ETag' => (string) $c->version]);
    }

    public function update(Request $r, string $id): JsonResponse
    {
        $d = Input::validate($r->all(), self::BODY_RULES, self::MSG);
        $actor = $this->user($r);
        $c = $this->svc->update($this->own($id, $actor), $actor, $d, $r->header('If-Match'));

        return response()->json($this->svc->detail($c, false), 200, ['ETag' => (string) $c->version]);
    }

    public function submit(Request $r, string $id): JsonResponse
    {
        $actor = $this->user($r);

        return response()->json($this->svc->detail($this->svc->submit($this->own($id, $actor), $actor, $r->boolean('copyright_confirmed')), false));
    }

    public function withdraw(Request $r, string $id): JsonResponse
    {
        $actor = $this->user($r);

        return response()->json($this->svc->detail($this->svc->withdraw($this->own($id, $actor), $actor), false));
    }

    public function revise(Request $r, string $id): JsonResponse
    {
        $actor = $this->user($r);

        return response()->json($this->svc->detail($this->svc->revise($this->own($id, $actor), $actor), false), 201);
    }

    /** Chủ xóa nội dung của mình; Moderator trở lên xóa được mọi nội dung. */
    public function destroy(Request $r, string $id): Response
    {
        $actor = $this->user($r);
        $this->svc->delete($this->notCourse($this->svc->find($id, $actor)), $actor, $r->boolean('confirm_unpublish'));

        return response()->noContent();
    }

    /** Khóa học được thao tác ở trình soạn khóa học (/mod/courses), không qua các endpoint tài liệu. */
    private function notCourse(\App\Models\Content $c): \App\Models\Content
    {
        if ($c->type === 'COURSE') {
            throw new \App\Support\ApiError(409, 'USE_COURSE_EDITOR', 'Hãy thao tác khóa học trong trình soạn khóa học');
        }

        return $c;
    }

    private function own(string $id, array $actor): \App\Models\Content
    {
        return $this->notCourse($this->svc->find($id, $actor, true));
    }
}
