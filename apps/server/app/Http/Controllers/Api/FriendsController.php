<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\LearningGoal;
use App\Models\User;
use App\Services\RateLimitService;
use App\Services\Social\NotificationService;
use App\Services\Social\Realtime;
use App\Services\Social\SocialService;
use App\Support\ApiError;
use App\Support\Crypto;
use App\Support\Input;
use App\Support\Time;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

/** Module 6 · Bạn bè (SCR-16), Tìm bạn (SCR-17), Lời mời (SCR-18), MD-04, MD-08, Xem hồ sơ — docs/02 mục 9.1–9.2. */
class FriendsController extends Controller
{
    public function __construct(private SocialService $social, private RateLimitService $rl) {}

    private static function like(string $s): string
    {
        return '%'.addcslashes($s, '%_\\').'%';
    }

    /** SCR-16: danh sách bạn (online trước, rồi theo tên). meta.requests = số lời mời đang chờ mình trả lời. */
    public function index(Request $r): JsonResponse
    {
        $me = $this->user($r)['id'];
        $d = Input::validate($r->query(), ['q' => 'nullable|string|max:100']);
        $page = Input::int($r->query('page'), 1, 1, 10000);
        $size = Input::int($r->query('page_size'), 20, 1, 50);
        $ids = $this->social->friendIds($me);
        $q = User::query()->whereIn('id', $ids);
        if ($s = trim($d['q'] ?? '')) {
            $q->where(fn ($w) => $w->where('full_name', 'like', self::like($s))->orWhere('display_name', 'like', self::like($s))->orWhere('email', mb_strtolower($s)));
        }
        $users = $q->get(['id', 'full_name', 'display_name', 'avatar_key', 'last_active_at'])
            ->sortBy(fn ($u) => [SocialService::isOnline($u->last_active_at) ? 0 : 1, mb_strtolower(SocialService::name($u))])->values();
        $total = $users->count();
        $rows = $users->slice(($page - 1) * $size, $size)->values();
        $streak = $this->social->streaks($rows->pluck('id')->all());

        return response()->json([
            'data' => $rows->map(fn ($u) => $this->social->card($u) + ['streak_days' => $streak[$u->id] ?? 0, 'is_online' => SocialService::isOnline($u->last_active_at)]),
            'meta' => ['page' => $page, 'page_size' => $size, 'total' => $total, 'total_pages' => (int) ceil($total / $size),
                'friends' => count($ids), 'requests' => DB::table('friend_requests')->where(['to_id' => $me, 'status' => 'PENDING'])->count()],
        ]);
    }

    /** MD-04: hủy kết bạn. Hội thoại chuyển chỉ đọc, lịch sử được giữ. */
    public function destroy(Request $r, string $userId): Response
    {
        $me = $this->user($r)['id'];
        [$a, $b] = SocialService::pair($me, $userId);
        DB::table('friendships')->where(['user_a' => $a, 'user_b' => $b])->delete() ?: throw ApiError::notFound();
        Realtime::push([$me, $userId], 'friend.removed', ['user_ids' => [$me, $userId]]);

        return response()->noContent();
    }

    /** SCR-17: tên (một phần), email (trùng khớp hoàn toàn — chống thu thập) hoặc mã người dùng. Tối đa 20 kết quả, 30 lần/phút. */
    public function search(Request $r): JsonResponse
    {
        $me = $this->user($r)['id'];
        $d = Input::validate($r->query(), ['q' => 'required|string|min:2|max:100'], ['q.min' => 'Nhập ít nhất 2 ký tự']);
        $this->rl->consume("usersearch:$me", 30, 60);
        $s = trim($d['q']);
        $users = User::query()->where('id', '!=', $me)->where('status', 'ACTIVE')
            ->where(fn ($w) => $w->where('full_name', 'like', self::like($s))->orWhere('display_name', 'like', self::like($s))->orWhere('email', mb_strtolower($s))->orWhere('user_code', $s))
            ->orderBy('full_name')->limit(20)->get(['id', 'full_name', 'display_name', 'avatar_key']);
        $rel = $this->social->relations($me, $users->pluck('id')->all());
        $bands = LearningGoal::query()->whereIn('user_id', $users->pluck('id'))->pluck('target_band', 'user_id');

        return response()->json(['data' => $users->map(fn ($u) => $this->social->card($u) + $rel[$u->id] + ['target_band' => $bands[$u->id] ?? null])]);
    }

    /** "Xem hồ sơ" (ý 4): không trả email; online chỉ hiện khi là bạn bè (ý 7). */
    public function profile(Request $r, string $id): JsonResponse
    {
        $me = $this->user($r)['id'];
        $u = User::query()->where('id', $id)->where('status', '!=', 'PENDING_VERIFICATION')->first() ?? throw ApiError::notFound();
        $rel = $id === $me ? ['relation' => 'SELF', 'request_id' => null] : $this->social->relations($me, [$id])[$id];

        return response()->json($this->social->card($u) + $rel + [
            'bio' => $u->bio, 'target_band' => LearningGoal::query()->where('user_id', $id)->value('target_band'),
            'streak_days' => $this->social->streaks([$id])[$id], 'joined_at' => Time::iso($u->created_at),
            'is_online' => $rel['relation'] === 'FRIENDS' ? SocialService::isOnline($u->last_active_at) : null,
        ]);
    }

    // ───────────── Lời mời kết bạn ─────────────

    public function requests(Request $r): JsonResponse
    {
        $me = $this->user($r)['id'];
        $d = Input::validate($r->query(), ['direction' => 'nullable|in:received,sent', 'q' => 'nullable|string|max:100']);
        $dir = $d['direction'] ?? 'received';
        [$mine, $other] = $dir === 'received' ? ['to_id', 'from_id'] : ['from_id', 'to_id'];
        $q = DB::table('friend_requests as f')->join('users as u', 'u.id', '=', "f.$other")->where("f.$mine", $me)->where('f.status', 'PENDING');
        if ($s = trim($d['q'] ?? '')) {
            $q->where(fn ($w) => $w->where('u.full_name', 'like', self::like($s))->orWhere('u.display_name', 'like', self::like($s))->orWhere('u.email', mb_strtolower($s)));
        }
        $rows = $q->orderByDesc('f.created_at')->limit(200)->get(['f.id', 'f.created_at', 'u.id as uid', 'u.full_name', 'u.display_name', 'u.avatar_key']);

        return response()->json([
            'data' => $rows->map(fn ($x) => ['id' => $x->id, 'created_at' => Time::iso($x->created_at),
                'user' => ['id' => $x->uid, 'name' => SocialService::name($x), 'avatar_url' => $this->social->avatarUrl($x->avatar_key)]]),
            'meta' => ['counts' => ['received' => DB::table('friend_requests')->where(['to_id' => $me, 'status' => 'PENDING'])->count(),
                'sent' => DB::table('friend_requests')->where(['from_id' => $me, 'status' => 'PENDING'])->count()]],
        ]);
    }

    private function befriend(string $x, string $y): void
    {
        [$a, $b] = SocialService::pair($x, $y);
        try {
            DB::table('friendships')->insert(['user_a' => $a, 'user_b' => $b, 'created_at' => Time::db()]);
        } catch (UniqueConstraintViolationException) {
        }
    }

    /** Gửi lời mời (NT-01). Người kia đã mời mình → tự thành bạn (NT-02 cho người kia). 50 lời mời/ngày. */
    public function send(Request $r): JsonResponse
    {
        $me = $this->user($r)['id'];
        $d = Input::validate($r->all(), ['to_user_id' => 'required|string|max:26']);
        $to = $d['to_user_id'];
        if ($to === $me) {
            throw ApiError::validation(['to_user_id' => 'Không thể kết bạn với chính mình']);
        }
        User::query()->where('id', $to)->where('status', 'ACTIVE')->exists() ?: throw ApiError::notFound();
        if ($this->social->areFriends($me, $to)) {
            throw new ApiError(409, 'ALREADY_FRIENDS', 'Hai bạn đã là bạn bè');
        }
        $theirs = DB::table('friend_requests')->where(['from_id' => $to, 'to_id' => $me, 'status' => 'PENDING'])->value('id');
        if ($theirs) {
            return $this->doAccept($theirs, $me);
        }
        if (DB::table('friend_requests')->where(['from_id' => $me, 'to_id' => $to, 'status' => 'PENDING'])->exists()) {
            throw new ApiError(409, 'REQUEST_EXISTS', 'Bạn đã gửi lời mời cho người này');
        }
        $this->rl->consume("friendreq:$me", 50, 86400, 'Bạn đã gửi quá nhiều lời mời hôm nay. Vui lòng thử lại vào ngày mai.');
        $id = Crypto::newId();
        DB::table('friend_requests')->insert(['id' => $id, 'from_id' => $me, 'to_id' => $to, 'status' => 'PENDING', 'created_at' => Time::db()]);
        NotificationService::notify($to, 'FRIEND_REQUEST_RECEIVED', NotificationService::nameOf($me).' đã gửi lời mời kết bạn', '/ban-be/loi-moi/', $me, "fr:$id");

        return response()->json(['id' => $id, 'relation' => 'REQUEST_SENT'], 201);
    }

    private function pending(string $id): object
    {
        return DB::table('friend_requests')->where('id', $id)->where('status', 'PENDING')->first() ?? throw ApiError::notFound();
    }

    private function doAccept(string $id, string $me): JsonResponse
    {
        $f = $this->pending($id);
        $f->to_id === $me ?: throw ApiError::notFound();
        DB::transaction(function () use ($f) {
            DB::table('friend_requests')->where('id', $f->id)->update(['status' => 'ACCEPTED', 'responded_at' => Time::db()]);
            $this->befriend($f->from_id, $f->to_id);
        });
        DB::table('notifications')->where(['user_id' => $me, 'group_key' => "fr:$f->id"])->whereNull('read_at')->update(['read_at' => Time::db()]);
        NotificationService::notify($f->from_id, 'FRIEND_REQUEST_ACCEPTED', NotificationService::nameOf($me).' đã chấp nhận lời mời kết bạn', '/ban-be/', $me);
        Realtime::push([$f->from_id, $me], 'friend.added', ['user_ids' => [$f->from_id, $me]]);

        return response()->json(['id' => $f->id, 'relation' => 'FRIENDS']);
    }

    public function accept(Request $r, string $id): JsonResponse
    {
        return $this->doAccept($id, $this->user($r)['id']);
    }

    /** "Từ chối": không báo cho người gửi. */
    public function decline(Request $r, string $id): Response
    {
        $me = $this->user($r)['id'];
        $f = $this->pending($id);
        $f->to_id === $me ?: throw ApiError::notFound();
        DB::table('friend_requests')->where('id', $id)->update(['status' => 'DECLINED', 'responded_at' => Time::db()]);
        DB::table('notifications')->where(['user_id' => $me, 'group_key' => "fr:$id"])->whereNull('read_at')->update(['read_at' => Time::db()]);

        return response()->noContent();
    }

    /** MD-08: thu hồi lời mời đã gửi; thông báo NT-01 của người nhận cũng bị gỡ. */
    public function cancel(Request $r, string $id): Response
    {
        $me = $this->user($r)['id'];
        $f = $this->pending($id);
        $f->from_id === $me ?: throw ApiError::notFound();
        DB::table('friend_requests')->where('id', $id)->update(['status' => 'CANCELLED', 'responded_at' => Time::db()]);
        DB::table('notifications')->where(['user_id' => $f->to_id, 'group_key' => "fr:$id"])->delete();

        return response()->noContent();
    }
}
