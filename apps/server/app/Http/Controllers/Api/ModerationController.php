<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AiJob;
use App\Models\Content;
use App\Models\Tag;
use App\Services\Content\ContentService;
use App\Services\Content\StructuredContent;
use App\Services\Exams\AttemptsService;
use App\Services\RateLimitService;
use App\Support\ApiError;
use App\Support\Crypto;
use App\Support\Input;
use App\Support\Time;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

/**
 * Kiểm duyệt (SCR-14, SCR-15, SCR32, SCR38) và Thư viện nội dung (362:5240) — docs/02 mục 6.3–6.5.
 * Moderator chỉ thấy nội dung của Contributor; Admin thấy cả nội dung của Moderator (X3).
 */
class ModerationController extends Controller
{
    public function __construct(private ContentService $svc, private RateLimitService $rl) {}

    /** Hàng chờ duyệt. */
    public function queue(Request $r): JsonResponse
    {
        $d = Input::validate($r->query(), [
            'type' => 'nullable|in:'.implode(',', ContentService::TYPES), 'contributor_id' => 'nullable|string|max:26',
            'from' => 'nullable|date_format:Y-m-d', 'to' => 'nullable|date_format:Y-m-d', 'sort' => 'nullable|in:newest,oldest',
        ]);
        $page = Input::int($r->query('page'), 1, 1, 100000);
        $size = Input::int($r->query('page_size'), 4, 1, 50);
        $actor = $this->user($r);
        $scope = fn () => Content::query()->where('status', 'PENDING')->whereIn('author_role', ContentService::reviewableRoles($actor['role']))->where('author_id', '!=', $actor['id'])
            ->when($actor['role'] !== 'ADMIN', fn ($b) => $b->whereNull('escalated_by'));
        $q = $scope()
            ->when($d['type'] ?? null, fn ($b, $t) => $b->where('type', $t))
            ->when($d['contributor_id'] ?? null, fn ($b, $u) => $b->where('author_id', $u))
            ->when($d['from'] ?? null, fn ($b, $f) => $b->where('submitted_at', '>=', Time::db(CarbonImmutable::parse("{$f}T00:00:00+07:00"))))
            ->when($d['to'] ?? null, fn ($b, $t) => $b->where('submitted_at', '<', Time::db(CarbonImmutable::parse("{$t}T00:00:00+07:00")->addDay())));
        $q = ($d['sort'] ?? 'newest') === 'oldest' ? $q->orderBy('submitted_at') : $q->orderByDesc('submitted_at');
        $total = (clone $q)->count();
        $rows = $q->offset(($page - 1) * $size)->limit($size)->get();
        $byType = $scope()->select('type', DB::raw('count(*) n'))->groupBy('type')->pluck('n', 'type');
        $users = ContentService::users($rows->pluck('author_id'));
        $contributors = ContentService::users($scope()->distinct()->pluck('author_id'));

        return response()->json([
            'data' => $rows->map(fn ($c) => $this->svc->row($c, $users)),
            'meta' => [
                'page' => $page, 'page_size' => $size, 'total' => $total, 'total_pages' => (int) ceil($total / $size),
                'counts_by_type' => ['all' => array_sum($byType->all())] + array_merge(array_fill_keys(ContentService::TYPES, 0), array_map('intval', $byType->all())),
                'contributors' => collect($contributors)->map(fn ($u) => ['id' => $u->id, 'name' => $u->display_name ?? $u->full_name])->values(),
            ],
        ]);
    }

    /** SCR-15: xem trước + khóa mềm 10 phút. */
    public function show(Request $r, string $id): JsonResponse
    {
        $actor = $this->user($r);
        $c = Content::find($id) ?? throw ApiError::notFound();
        if (! in_array($c->author_role, ContentService::reviewableRoles($actor['role']), true) && $c->status === 'PENDING') {
            throw ApiError::notFound();
        }
        $this->svc->lock($c, $actor);

        return response()->json($this->svc->detail($c->fresh(), true));
    }

    public function approve(Request $r, string $id): JsonResponse
    {
        $d = Input::validate($r->all(), ['publish_at' => 'nullable|date', 'note_to_contributor' => 'nullable|string|max:500']);
        $at = null;
        if (! empty($d['publish_at'])) {
            $parsed = CarbonImmutable::parse($d['publish_at'])->utc();
            if ($parsed->isPast()) {
                throw ApiError::validation(['publish_at' => 'Thời điểm hiển thị phải ở tương lai. Hãy chọn lại hoặc chọn "Hiển thị ngay".']);
            }
            $at = $parsed;
        }
        $c = Content::find($id) ?? throw ApiError::notFound();

        return response()->json($this->svc->detail($this->svc->approve($c, $this->user($r), $at, $d['note_to_contributor'] ?? null), true));
    }

    public function reject(Request $r, string $id): JsonResponse
    {
        $d = Input::validate($r->all(), ['reason_code' => 'required|in:'.implode(',', ContentService::REASONS), 'comment' => 'required|string|min:10|max:500'],
            ['reason_code.required' => 'Vui lòng chọn lý do', 'comment.required' => 'Vui lòng nhập nhận xét', 'comment.min' => 'Nhận xét tối thiểu 10 ký tự', 'comment.max' => 'Nhận xét tối đa 500 ký tự']);
        $c = Content::find($id) ?? throw ApiError::notFound();

        return response()->json($this->svc->detail($this->svc->reject($c, $this->user($r), $d['reason_code'], trim($d['comment'])), true));
    }

    /** SCR38 (cách 3): Moderator nhập / sửa đề có cấu trúc. */
    public function putStructured(Request $r, string $id): JsonResponse
    {
        $c = Content::find($id) ?? throw ApiError::notFound();
        $actor = $this->user($r);
        if (! in_array($c->type, ['EXAM', 'QUESTION'], true) || ! in_array($c->status, ['DRAFT', 'PENDING', 'REJECTED'], true)) {
            throw new ApiError(409, 'INVALID_STATE', 'Không sửa được cấu trúc của tài liệu này');
        }
        if ($c->author_id !== $actor['id'] && ! in_array($c->author_role, ContentService::reviewableRoles($actor['role']), true)) {
            throw ApiError::forbidden();
        }
        $sc = StructuredContent::validate($r->input('structured_content'));
        $c->update(['structured_content' => $sc, 'version' => $c->version + 1, 'updated_at' => Time::now()]);
        $this->svc->event($c, $actor['id'], 'STRUCTURE_EDITED');

        return response()->json($this->svc->detail($c, true));
    }

    /** SCR38 · "Gửi Admin duyệt". */
    public function escalate(Request $r, string $id): JsonResponse
    {
        $c = Content::find($id) ?? throw ApiError::notFound();

        return response()->json($this->svc->detail($this->svc->escalate($c, $this->user($r)), true));
    }

    /** Cách 2: AI đọc tệp đính kèm rồi phân giải thành đề có cấu trúc. Kết quả luôn phải được người xem lại. */
    public function aiParse(Request $r, string $id): JsonResponse
    {
        $actor = $this->user($r);
        $c = $this->svc->find($id, $actor);
        if (! in_array($c->type, ['EXAM', 'QUESTION'], true) || ! $c->attachment_upload_ids) {
            throw ApiError::validation(['attachment_upload_ids' => 'Tài liệu chưa có tệp để phân giải']);
        }
        $this->rl->consume("aiparse:{$actor['id']}", 10, 3600, 'Bạn đã yêu cầu phân giải quá nhiều lần. Vui lòng thử lại sau.');
        $jobId = Crypto::newId();
        AiJob::create(['id' => $jobId, 'type' => 'AI_PARSE_EXAM', 'ref_id' => $c->id, 'status' => 'QUEUED', 'tries' => 0, 'created_at' => Time::now()]);
        AttemptsService::enqueueAi($jobId);

        return response()->json(['job_id' => $jobId, 'status' => 'QUEUED'], 202);
    }

    public function aiParseStatus(Request $r, string $id): JsonResponse
    {
        $c = $this->svc->find($id, $this->user($r));
        $j = AiJob::query()->where(['type' => 'AI_PARSE_EXAM', 'ref_id' => $c->id])->orderByDesc('created_at')->first() ?? throw ApiError::notFound();

        return response()->json(['job_id' => $j->id, 'status' => $j->status, 'structured_content' => $j->status === 'DONE' ? ($j->output['structured_content'] ?? null) : null,
            'summary' => $j->output['summary'] ?? null, 'error' => $j->status === 'FAILED' ? 'Không phân giải được tệp. Vui lòng thử lại hoặc nhập tay.' : null]);
    }

    // ───────────── Thư viện nội dung ─────────────

    public function library(Request $r): JsonResponse
    {
        $d = Input::validate($r->query(), [
            'q' => 'nullable|string|max:100', 'type' => 'nullable|in:'.implode(',', ContentService::TYPES),
            'status' => 'nullable|in:VISIBLE,REMOVED', 'tag' => 'nullable|string|max:26', 'sort' => 'nullable|in:reviewed_desc,reviewed_asc,usage_desc',
        ]);
        $page = Input::int($r->query('page'), 1, 1, 100000);
        $size = Input::int($r->query('page_size'), 11, 1, 50);
        $q = Content::query()->whereNull('revision_of')
            ->when(($d['status'] ?? null) === 'VISIBLE', fn ($b) => $b->where('status', 'APPROVED'), fn ($b) => $b->when(($d['status'] ?? null) === 'REMOVED', fn ($x) => $x->where('status', 'REMOVED'), fn ($x) => $x->whereIn('status', ['APPROVED', 'REMOVED'])))
            ->when($d['type'] ?? null, fn ($b, $t) => $b->where('type', $t))
            ->when($d['tag'] ?? null, fn ($b, $t) => $b->whereIn('id', DB::table('content_tag')->where('tag_id', $t)->select('content_id')))
            ->when(trim($d['q'] ?? ''), fn ($b, $s) => $b->where('title', 'like', '%'.addcslashes($s, '%_\\').'%'));
        $q = match ($d['sort'] ?? 'reviewed_desc') { 'reviewed_asc' => $q->orderBy('reviewed_at'), 'usage_desc' => $q->orderByDesc('usage_count'), default => $q->orderByDesc('reviewed_at') };
        $total = (clone $q)->count();
        $rows = $q->offset(($page - 1) * $size)->limit($size)->get();
        $users = ContentService::users($rows->pluck('author_id'));
        $tags = DB::table('content_tag')->join('tags', 'tags.id', '=', 'content_tag.tag_id')->whereIn('content_id', $rows->pluck('id'))->get(['content_id', 'tags.id', 'tags.name'])->groupBy('content_id');

        return response()->json([
            'data' => $rows->map(fn ($c) => $this->svc->row($c, $users) + ['tags' => ($tags[$c->id] ?? collect())->map(fn ($t) => ['id' => $t->id, 'name' => $t->name])->values()]),
            'meta' => ['page' => $page, 'page_size' => $size, 'total' => $total, 'total_pages' => (int) ceil($total / $size)],
        ]);
    }

    public function remove(Request $r, string $id): JsonResponse
    {
        $d = Input::validate($r->all(), ['reason' => 'required|string|min:1|max:500'], ['reason.required' => 'Vui lòng nhập lý do']);
        $c = Content::find($id) ?? throw ApiError::notFound();

        return response()->json($this->svc->row($this->svc->remove($c, $this->user($r), trim($d['reason']))));
    }

    public function restore(Request $r, string $id): JsonResponse
    {
        $c = Content::find($id) ?? throw ApiError::notFound();

        return response()->json($this->svc->row($this->svc->restore($c, $this->user($r))));
    }

    public function tags(): JsonResponse
    {
        $counts = DB::table('content_tag')->select('tag_id', DB::raw('count(*) n'))->groupBy('tag_id')->pluck('n', 'tag_id');

        return response()->json(['data' => Tag::query()->orderBy('name')->get()->map(fn ($t) => ['id' => $t->id, 'name' => $t->name, 'count' => (int) ($counts[$t->id] ?? 0)])]);
    }

    public function createTag(Request $r): JsonResponse
    {
        $d = Input::validate($r->all(), ['name' => 'required|string|min:1|max:50']);
        $name = trim($d['name']);
        if (Tag::query()->where('name', $name)->exists()) {
            throw ApiError::validation(['name' => 'Nhãn đã tồn tại']);
        }
        $t = Tag::create(['id' => Crypto::newId(), 'name' => $name, 'created_at' => Time::now()]);

        return response()->json(['id' => $t->id, 'name' => $t->name], 201);
    }

    public function updateTag(Request $r, string $id): JsonResponse
    {
        $d = Input::validate($r->all(), ['name' => 'required|string|min:1|max:50']);
        $t = Tag::find($id) ?? throw ApiError::notFound();
        $name = trim($d['name']);
        if (Tag::query()->where('name', $name)->where('id', '!=', $id)->exists()) {
            throw ApiError::validation(['name' => 'Nhãn đã tồn tại']);
        }
        $t->update(['name' => $name]);

        return response()->json(['id' => $t->id, 'name' => $t->name]);
    }

    public function deleteTag(string $id): Response
    {
        Tag::query()->where('id', $id)->delete() ?: throw ApiError::notFound();

        return response()->noContent();
    }

    public function setTags(Request $r, string $id): JsonResponse
    {
        $d = Input::validate($r->all(), ['tag_ids' => 'present|array|max:20', 'tag_ids.*' => 'string|max:26|distinct']);
        $c = Content::find($id) ?? throw ApiError::notFound();
        $ids = Tag::query()->whereIn('id', $d['tag_ids'])->pluck('id');
        DB::transaction(function () use ($c, $ids) {
            DB::table('content_tag')->where('content_id', $c->id)->delete();
            DB::table('content_tag')->insert($ids->map(fn ($t) => ['content_id' => $c->id, 'tag_id' => $t])->all());
        });

        return response()->json(['tag_ids' => $ids->values()]);
    }
}
