<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Middleware\Authenticate;
use App\Models\Comment;
use App\Models\Content;
use App\Models\LearningGoal;
use App\Models\Like;
use App\Models\Post;
use App\Models\Upload;
use App\Services\Content\ContentService;
use App\Services\RateLimitService;
use App\Services\Social\NotificationService;
use App\Services\Social\SocialService;
use App\Services\StorageService;
use App\Services\UploadsService;
use App\Support\ApiError;
use App\Support\Crypto;
use App\Support\Input;
use App\Support\Time;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

/**
 * Bài đăng / Diễn đàn (docs/02 mục 6.6): danh sách & chi tiết cho người học (SCR41, SCR42), quản lý bài đăng
 * cho Moderator/Admin (364:6249), bình luận lồng 2 cấp, lượt thích.
 */
class PostsController extends Controller
{
    public const CATEGORIES = ['ANNOUNCEMENT', 'TIP', 'NEWS', 'DISCUSSION'];

    public function __construct(private StorageService $storage, private UploadsService $uploads, private RateLimitService $rl) {}

    private function visible(): Builder
    {
        return Post::query()->where('status', 'PUBLISHED')->where('publish_at', '<=', Time::db());
    }

    private function cover(?string $uploadId): ?string
    {
        $u = $uploadId ? Upload::find($uploadId) : null;

        return $u ? $this->storage->signedUrl($u->storage_key, $u->mime, 3600)['url'] : null;
    }

    private function card(Post $p, array $users, array $liked = []): array
    {
        $a = $users[$p->author_id] ?? null;

        return [
            'id' => $p->id, 'category' => $p->category, 'title' => $p->title, 'excerpt' => mb_substr(trim(preg_replace('/\s+/', ' ', strip_tags($p->body_html))), 0, 200),
            'cover_url' => $this->cover($p->cover_upload_id), 'pinned' => $p->pinned, 'author' => $a ? ['id' => $a->id, 'name' => $a->display_name ?? $a->full_name, 'avatar_url' => app(SocialService::class)->avatarUrl($a->avatar_key), 'role' => $a->role] : null,
            'hashtags' => $p->hashtags ?? [], 'publish_at' => Time::iso($p->publish_at), 'like_count' => $p->like_count, 'comment_count' => $p->comment_count, 'view_count' => $p->view_count, 'liked' => isset($liked[$p->id]),
        ];
    }

    // ───────────── Người học ─────────────

    public function index(Request $r): JsonResponse
    {
        $d = Input::validate($r->query(), ['category' => 'nullable|in:'.implode(',', self::CATEGORIES), 'q' => 'nullable|string|max:100', 'tag' => 'nullable|string|max:30']);
        $page = Input::int($r->query('page'), 1, 1, 100000);
        $size = Input::int($r->query('page_size'), 10, 1, 50);
        $q = $this->visible()->when($d['category'] ?? null, fn ($b, $c) => $b->where('category', $c))
            ->when(trim($d['q'] ?? ''), fn ($b, $s) => $b->where(fn ($w) => $w->where('title', 'like', '%'.addcslashes($s, '%_\\').'%')->orWhere('body_markdown', 'like', '%'.addcslashes($s, '%_\\').'%')))
            ->when(ltrim($d['tag'] ?? '', '#'), fn ($b, $t) => $b->where(fn ($w) => $w->whereJsonContains('hashtags', $t)
                // Không phân biệt hoa/thường: #listening khớp #Listening.
                ->orWhereRaw('LOWER(hashtags) LIKE ?', ['%'.addcslashes(json_encode(mb_strtolower($t)), '%_\\').'%'])));
        $total = (clone $q)->count();
        // Bài ghim đứng đầu.
        $rows = $q->orderByDesc('pinned')->orderByDesc('publish_at')->offset(($page - 1) * $size)->limit($size)->get();
        $uid = $this->user($r)['id'];
        $liked = Like::query()->where(['user_id' => $uid, 'target_type' => 'POST'])->whereIn('target_id', $rows->pluck('id'))->pluck('target_id')->flip()->all();
        $users = ContentService::users($rows->pluck('author_id'));

        return response()->json(['data' => $rows->map(fn ($p) => $this->card($p, $users, $liked)), 'meta' => ['page' => $page, 'page_size' => $size, 'total' => $total, 'total_pages' => (int) ceil($total / $size)]]);
    }

    public function show(Request $r, string $id): JsonResponse
    {
        $actor = $this->user($r);
        $isMod = Authenticate::ROLE_RANK[$actor['role']] >= Authenticate::ROLE_RANK['MODERATOR'];
        $p = ($isMod ? Post::query() : $this->visible())->where('id', $id)->first() ?? throw ApiError::notFound();
        if ($this->rl->peek("view:$id:{$actor['id']}") === 0) {
            $this->rl->hit("view:$id:{$actor['id']}", 3600);
            Post::query()->where('id', $id)->increment('view_count');
        }
        $users = ContentService::users([$p->author_id]);
        $liked = Like::query()->where(['user_id' => $actor['id'], 'target_type' => 'POST', 'target_id' => $id])->exists() ? [$id => true] : [];

        $words = count(preg_split('/\s+/u', trim(html_entity_decode(strip_tags((string) $p->body_html))), -1, PREG_SPLIT_NO_EMPTY));
        $related = $this->visible()->where('category', $p->category)->where('id', '!=', $p->id)->orderByDesc('publish_at')->limit(3)->get(['id', 'title', 'category']);
        $author = $users[$p->author_id] ?? null;

        return response()->json($this->card($p, $users, $liked) + [
            'body_html' => $p->body_html, 'status' => $p->status, 'comments_locked' => $p->comments_locked, 'reading_minutes' => max(1, (int) ceil($words / 200)),
            'author_stats' => $author ? [
                'contributions' => Content::query()->where('author_id', $author->id)->where('status', 'APPROVED')->count(),
                'target_band' => LearningGoal::query()->where('user_id', $author->id)->value('target_band'),
            ] : null,
            'related' => $related->map(fn ($x) => ['id' => $x->id, 'title' => $x->title, 'category' => $x->category])->values(),
        ]);
    }

    /** "Chủ đề nổi bật": hashtag dùng nhiều nhất trong bài đang hiển thị 90 ngày gần đây. */
    public function tags(): JsonResponse
    {
        $count = [];
        foreach ($this->visible()->where('publish_at', '>=', Time::db(Time::now()->subDays(90)))->whereNotNull('hashtags')->pluck('hashtags') as $tags) {
            foreach ((array) $tags as $t) {
                $k = mb_strtolower($t);
                $count[$k] = ['tag' => $count[$k]['tag'] ?? $t, 'n' => ($count[$k]['n'] ?? 0) + 1];
            }
        }
        usort($count, fn ($a, $b) => $b['n'] <=> $a['n']);

        return response()->json(['data' => array_map(fn ($x) => $x['tag'], array_slice(array_values($count), 0, 8))]);
    }

    // ───────────── Bình luận ─────────────

    private function commentRow(Comment $c, array $users, array $liked): array
    {
        $a = $users[$c->author_id] ?? null;
        $deleted = (bool) $c->deleted_at;

        return [
            'id' => $c->id, 'parent_id' => $c->parent_id, 'body' => $deleted ? null : $c->body, 'deleted' => $deleted, 'edited' => (bool) $c->edited_at,
            'author' => $a && ! $deleted ? ['id' => $a->id, 'name' => $a->display_name ?? $a->full_name, 'avatar_url' => app(SocialService::class)->avatarUrl($a->avatar_key), 'role' => $a->role] : null,
            'like_count' => $c->like_count, 'reply_count' => $c->reply_count, 'liked' => isset($liked[$c->id]), 'created_at' => Time::iso($c->created_at),
        ];
    }

    public function comments(Request $r, string $id): JsonResponse
    {
        // Cùng quy tắc với show(): Moderator xem được bài nháp/đã lên lịch nên cũng xem được bình luận của bài đó.
        $isMod = Authenticate::ROLE_RANK[$this->user($r)['role']] >= Authenticate::ROLE_RANK['MODERATOR'];
        ($isMod ? Post::query() : $this->visible())->where('id', $id)->exists() ?: throw ApiError::notFound();
        $d = Input::validate($r->query(), ['sort' => 'nullable|in:newest,top']);
        $page = Input::int($r->query('page'), 1, 1, 100000);
        $q = Comment::query()->where('post_id', $id)->whereNull('parent_id');
        $q = ($d['sort'] ?? 'newest') === 'top' ? $q->orderByDesc('like_count')->orderByDesc('created_at') : $q->orderByDesc('created_at');
        $total = (clone $q)->count();
        $rows = $q->offset(($page - 1) * 20)->limit(20)->get();
        // Mỗi bình luận kèm 3 trả lời đầu.
        $replies = Comment::query()->whereIn('parent_id', $rows->pluck('id'))->orderBy('created_at')->get()->groupBy('parent_id')->map(fn ($g) => $g->take(3));
        $all = $rows->concat($replies->flatten());
        $users = ContentService::users($all->pluck('author_id'));
        $liked = Like::query()->where(['user_id' => $this->user($r)['id'], 'target_type' => 'COMMENT'])->whereIn('target_id', $all->pluck('id'))->pluck('target_id')->flip()->all();

        return response()->json([
            'data' => $rows->map(fn ($c) => $this->commentRow($c, $users, $liked) + ['replies' => ($replies[$c->id] ?? collect())->map(fn ($x) => $this->commentRow($x, $users, $liked))->values()]),
            'meta' => ['page' => $page, 'page_size' => 20, 'total' => $total, 'total_pages' => (int) ceil($total / 20)],
        ]);
    }

    public function replies(Request $r, string $id): JsonResponse
    {
        $rows = Comment::query()->where('parent_id', $id)->orderBy('created_at')->limit(200)->get();
        $users = ContentService::users($rows->pluck('author_id'));
        $liked = Like::query()->where(['user_id' => $this->user($r)['id'], 'target_type' => 'COMMENT'])->whereIn('target_id', $rows->pluck('id'))->pluck('target_id')->flip()->all();

        return response()->json(['data' => $rows->map(fn ($c) => $this->commentRow($c, $users, $liked))]);
    }

    public function comment(Request $r, string $id): JsonResponse
    {
        $d = Input::validate($r->all(), ['body' => 'required|string|max:2000', 'parent_id' => 'nullable|string|max:26'], ['body.required' => 'Vui lòng nhập bình luận', 'body.max' => 'Bình luận tối đa 2000 ký tự']);
        $body = trim($d['body']);
        if ($body === '') {
            throw ApiError::validation(['body' => 'Vui lòng nhập bình luận']);
        }
        $p = $this->visible()->where('id', $id)->first() ?? throw ApiError::notFound();
        if ($p->comments_locked) {
            throw new ApiError(403, 'COMMENTS_LOCKED', 'Bài đăng đã khóa bình luận');
        }
        $uid = $this->user($r)['id'];
        $this->rl->consume("comment:$uid", 10, 60, 'Bạn bình luận quá nhanh. Vui lòng thử lại sau.');
        $parent = null;
        if (! empty($d['parent_id'])) {
            $parent = Comment::query()->where(['id' => $d['parent_id'], 'post_id' => $id])->first() ?? throw ApiError::validation(['parent_id' => 'Bình luận không tồn tại']);
            // Lồng tối đa 2 cấp: trả lời một trả lời thì gắn vào bình luận gốc.
            if ($parent->parent_id) {
                $parent = Comment::find($parent->parent_id);
            }
        }
        $c = DB::transaction(function () use ($id, $uid, $body, $parent) {
            $c = Comment::create(['id' => Crypto::newId(), 'post_id' => $id, 'author_id' => $uid, 'parent_id' => $parent?->id, 'body' => $body, 'created_at' => Time::now()]);
            Post::query()->where('id', $id)->increment('comment_count');
            if ($parent) {
                Comment::query()->where('id', $parent->id)->increment('reply_count');
            }

            return $c;
        });
        // Thông báo "có người trả lời" cho tác giả bài đăng và người viết bình luận gốc (docs/15 ý 12).
        $who = NotificationService::nameOf($uid);
        $quote = NotificationService::quote($body);
        if ($p->author_id && $p->author_id !== $uid) {
            NotificationService::notify($p->author_id, 'POST_REPLY', $who.' đã bình luận bài "'.NotificationService::quote($p->title, 50).'": "'.$quote.'"', "/dien-dan/$id/", $uid);
        }
        if ($parent && $parent->author_id !== $uid && $parent->author_id !== $p->author_id) {
            NotificationService::notify($parent->author_id, 'POST_REPLY', $who.' đã trả lời bình luận của bạn: "'.$quote.'"', "/dien-dan/$id/", $uid);
        }

        return response()->json($this->commentRow($c, ContentService::users([$uid]), []), 201);
    }

    /** Người viết sửa trong 15 phút đầu. */
    public function updateComment(Request $r, string $id): JsonResponse
    {
        $d = Input::validate($r->all(), ['body' => 'required|string|min:1|max:2000']);
        $uid = $this->user($r)['id'];
        $c = Comment::query()->where(['id' => $id, 'author_id' => $uid])->whereNull('deleted_at')->first() ?? throw ApiError::notFound();
        if ($c->created_at->diffInMinutes(Time::now()) > 15) {
            throw new ApiError(409, 'EDIT_WINDOW_CLOSED', 'Chỉ sửa được bình luận trong 15 phút đầu');
        }
        $c->update(['body' => trim($d['body']), 'edited_at' => Time::now()]);

        return response()->json($this->commentRow($c, ContentService::users([$uid]), []));
    }

    /** Xóa mềm: hiện "Bình luận đã bị xóa". Người viết hoặc Moderator trở lên. */
    public function deleteComment(Request $r, string $id): Response
    {
        $actor = $this->user($r);
        $c = Comment::query()->where('id', $id)->whereNull('deleted_at')->first() ?? throw ApiError::notFound();
        if ($c->author_id !== $actor['id'] && Authenticate::ROLE_RANK[$actor['role']] < Authenticate::ROLE_RANK['MODERATOR']) {
            throw ApiError::notFound();
        }
        $c->update(['deleted_at' => Time::now()]);

        return response()->noContent();
    }

    public function like(Request $r, string $type, string $id): JsonResponse
    {
        $type = strtoupper($type) === 'POSTS' ? 'POST' : 'COMMENT';
        $uid = $this->user($r)['id'];
        $exists = $type === 'POST' ? $this->visible()->where('id', $id)->exists() : Comment::query()->where('id', $id)->whereNull('deleted_at')->exists();
        $exists ?: throw ApiError::notFound();
        $on = $r->isMethod('PUT');
        DB::transaction(function () use ($type, $id, $uid, $on) {
            $where = ['user_id' => $uid, 'target_type' => $type, 'target_id' => $id];
            $model = $type === 'POST' ? Post::query() : Comment::query();
            if ($on && ! Like::query()->where($where)->exists()) {
                Like::query()->insert($where + ['created_at' => Time::db()]);
                $model->where('id', $id)->increment('like_count');
            } elseif (! $on && Like::query()->where($where)->delete()) {
                $model->where('id', $id)->where('like_count', '>', 0)->decrement('like_count');
            }
        });
        $count = ($type === 'POST' ? Post::query() : Comment::query())->where('id', $id)->value('like_count');

        return response()->json(['liked' => $on, 'like_count' => (int) $count]);
    }

    // ───────────── Quản lý bài đăng (Moderator/Admin) ─────────────

    /** "Đã lên lịch" = PUBLISHED có publish_at ở tương lai. */
    private static function modStatus(Post $p): string
    {
        return $p->status === 'PUBLISHED' && $p->publish_at && $p->publish_at->isFuture() ? 'SCHEDULED' : $p->status;
    }

    public function modIndex(Request $r): JsonResponse
    {
        $d = Input::validate($r->query(), [
            'status' => 'nullable|in:DRAFT,SCHEDULED,PUBLISHED,REMOVED', 'category' => 'nullable|in:'.implode(',', self::CATEGORIES),
            'author_id' => 'nullable|string|max:26', 'q' => 'nullable|string|max:100', 'sort' => 'nullable|in:newest,oldest',
        ]);
        $page = Input::int($r->query('page'), 1, 1, 100000);
        $size = Input::int($r->query('page_size'), 9, 1, 50);
        $now = Time::db();
        $status = fn (Builder $b, ?string $s) => match ($s) {
            'DRAFT' => $b->where('status', 'DRAFT'),
            'SCHEDULED' => $b->where('status', 'PUBLISHED')->where('publish_at', '>', $now),
            'PUBLISHED' => $b->where('status', 'PUBLISHED')->where('publish_at', '<=', $now),
            'REMOVED' => $b->where('status', 'REMOVED'),
            default => $b->where('status', '!=', 'REMOVED'),
        };
        $base = fn () => Post::query();
        $q = $status($base(), $d['status'] ?? null)
            ->when($d['category'] ?? null, fn ($b, $c) => $b->where('category', $c))
            ->when($d['author_id'] ?? null, fn ($b, $a) => $b->where('author_id', $a))
            ->when(trim($d['q'] ?? ''), fn ($b, $s) => $b->where('title', 'like', '%'.addcslashes($s, '%_\\').'%'));
        $q = ($d['sort'] ?? 'newest') === 'oldest' ? $q->orderBy('updated_at') : $q->orderByDesc('pinned')->orderByDesc('updated_at');
        $total = (clone $q)->count();
        $rows = $q->offset(($page - 1) * $size)->limit($size)->get();
        $users = ContentService::users($rows->pluck('author_id'));
        $authors = ContentService::users(Post::query()->distinct()->pluck('author_id'));

        return response()->json([
            'data' => $rows->map(fn ($p) => $this->card($p, $users) + ['status' => self::modStatus($p), 'comments_locked' => $p->comments_locked, 'updated_at' => Time::iso($p->updated_at)]),
            'meta' => [
                'page' => $page, 'page_size' => $size, 'total' => $total, 'total_pages' => (int) ceil($total / $size),
                'counts' => ['all' => $status($base(), null)->count(), 'DRAFT' => $status($base(), 'DRAFT')->count(), 'SCHEDULED' => $status($base(), 'SCHEDULED')->count(), 'PUBLISHED' => $status($base(), 'PUBLISHED')->count()],
                'authors' => collect($authors)->map(fn ($u) => ['id' => $u->id, 'name' => $u->display_name ?? $u->full_name])->values(),
            ],
        ]);
    }

    private function input(Request $r, bool $create): array
    {
        $req = $create ? 'required|' : 'sometimes|';

        return Input::validate($r->all(), [
            'title' => $req.'string|min:1|max:200', 'category' => $req.'in:'.implode(',', self::CATEGORIES), 'body_markdown' => $req.'string|max:50000',
            'cover_upload_id' => 'nullable|string|max:26', 'publish_at' => 'nullable|date', 'pinned' => 'nullable|boolean', 'publish' => 'nullable|boolean',
        ], ['title.required' => 'Vui lòng nhập tiêu đề', 'body_markdown.required' => 'Vui lòng nhập nội dung', 'category.required' => 'Vui lòng chọn loại bài đăng']);
    }

    /** Moderator/Admin soạn trực tiếp, không cần duyệt. `publish=false` = lưu nháp. */
    public function store(Request $r): JsonResponse
    {
        $d = $this->input($r, true);
        $actor = $this->user($r);
        if (! empty($d['cover_upload_id'])) {
            $this->uploads->own($actor['id'], $d['cover_upload_id'], 'COVER');
        }
        $now = Time::now();
        $p = Post::create([
            'id' => Crypto::newId(), 'author_id' => $actor['id'], 'category' => $d['category'], 'title' => trim($d['title']), 'body_markdown' => $d['body_markdown'],
            'body_html' => ContentService::markdown($d['body_markdown']), 'cover_upload_id' => $d['cover_upload_id'] ?? null,
            'status' => ($d['publish'] ?? true) ? 'PUBLISHED' : 'DRAFT', 'publish_at' => isset($d['publish_at']) ? CarbonImmutable::parse($d['publish_at'])->utc() : (($d['publish'] ?? true) ? $now : null),
            'pinned' => (bool) ($d['pinned'] ?? false), 'created_at' => $now, 'updated_at' => $now,
        ]);

        return response()->json($this->card($p, ContentService::users([$actor['id']])) + ['status' => self::modStatus($p), 'body_markdown' => $p->body_markdown], 201);
    }

    public function modShow(string $id): JsonResponse
    {
        $p = Post::find($id) ?? throw ApiError::notFound();

        return response()->json($this->card($p, ContentService::users([$p->author_id])) + ['status' => self::modStatus($p), 'body_markdown' => $p->body_markdown, 'cover_upload_id' => $p->cover_upload_id, 'comments_locked' => $p->comments_locked]);
    }

    public function update(Request $r, string $id): JsonResponse
    {
        $d = $this->input($r, false);
        $p = Post::find($id) ?? throw ApiError::notFound();
        if ($p->content_id) {
            throw new ApiError(409, 'INVALID_STATE', 'Bài của Contributor được sửa qua luồng đóng góp');
        }
        if (! empty($d['cover_upload_id']) && $d['cover_upload_id'] !== $p->cover_upload_id) {
            $this->uploads->own($this->user($r)['id'], $d['cover_upload_id'], 'COVER');
        }
        $f = array_intersect_key($d, array_flip(['title', 'category', 'cover_upload_id', 'pinned']));
        if (isset($d['body_markdown'])) {
            $f += ['body_markdown' => $d['body_markdown'], 'body_html' => ContentService::markdown($d['body_markdown'])];
        }
        if (array_key_exists('publish_at', $d)) {
            $f['publish_at'] = $d['publish_at'] ? CarbonImmutable::parse($d['publish_at'])->utc() : null;
        }
        if (isset($d['publish'])) {
            $f['status'] = $d['publish'] ? 'PUBLISHED' : 'DRAFT';
            if ($d['publish'] && empty($f['publish_at']) && (array_key_exists('publish_at', $f) || ! $p->publish_at || $p->status === 'DRAFT')) {
                $f['publish_at'] = Time::now();
            }
        }
        $p->update($f + ['updated_at' => Time::now()]);

        return response()->json($this->card($p, ContentService::users([$p->author_id])) + ['status' => self::modStatus($p), 'body_markdown' => $p->body_markdown]);
    }

    public function pin(Request $r, string $id): JsonResponse
    {
        $p = Post::find($id) ?? throw ApiError::notFound();
        $p->update(['pinned' => str_ends_with($r->path(), '/pin')]);

        return response()->json(['pinned' => $p->pinned]);
    }

    public function lockComments(Request $r, string $id): JsonResponse
    {
        $p = Post::find($id) ?? throw ApiError::notFound();
        $p->update(['comments_locked' => ! $r->boolean('unlock')]);

        return response()->json(['comments_locked' => $p->comments_locked]);
    }

    public function destroy(string $id): Response
    {
        Post::query()->where('id', $id)->update(['status' => 'REMOVED', 'pinned' => false]) ?: throw ApiError::notFound();

        return response()->noContent();
    }
}
