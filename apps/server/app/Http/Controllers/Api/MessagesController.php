<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Upload;
use App\Models\User;
use App\Services\RateLimitService;
use App\Services\Social\NotificationService;
use App\Services\Social\Realtime;
use App\Services\Social\SocialService;
use App\Services\StorageService;
use App\Services\UploadsService;
use App\Support\ApiError;
use App\Support\Crypto;
use App\Support\Input;
use App\Support\Time;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Throwable;

/**
 * Module 6 · Hộp thư (SCR-19) và khung chat (SCR-20) — docs/02 mục 9.3, docs/15 ý 2, 3, 8, 9.
 * Chỉ bạn bè nhắn được cho nhau; hủy kết bạn → hội thoại chỉ đọc. Nội dung mã hóa khi lưu (Crypt, APP_KEY).
 */
class MessagesController extends Controller
{
    public function __construct(private SocialService $social, private UploadsService $uploads, private StorageService $storage, private RateLimitService $rl) {}

    private function conv(string $id, string $me): object
    {
        $c = DB::table('conversations')->where('id', $id)->first();
        if (! $c || ($c->user_a !== $me && $c->user_b !== $me)) {
            throw ApiError::notFound();
        }

        return $c;
    }

    private static function other(object $c, string $me): string
    {
        return $c->user_a === $me ? $c->user_b : $c->user_a;
    }

    private static function plain(?string $enc): ?string
    {
        if ($enc === null) {
            return null;
        }
        try {
            return Crypt::decryptString($enc);
        } catch (Throwable) {
            return null;
        }
    }

    /** Dòng xem trước ở SCR-19: "Bạn: …", "Tin nhắn đã bị thu hồi", "[Ảnh]", "[Tệp] tên". */
    private function preview(?object $m, string $me): ?string
    {
        if (! $m) {
            return null;
        }
        $mine = $m->sender_id === $me ? 'Bạn: ' : '';
        if ($m->deleted_at) {
            return $mine.'Tin nhắn đã bị thu hồi';
        }
        $body = self::plain($m->body_enc);
        if (($body === null || $body === '') && $m->attachment_upload_id) {
            $u = Upload::find($m->attachment_upload_id);
            $body = $u && str_starts_with($u->mime, 'image/') ? '[Ảnh]' : '[Tệp] '.($u->original_name ?? '');
        }

        return $mine.NotificationService::quote((string) $body, 80);
    }

    private function unread(object $c, string $me): int
    {
        $last = DB::table('conversation_members')->where(['conversation_id' => $c->id, 'user_id' => $me])->value('last_read_id');

        return DB::table('messages')->where('conversation_id', $c->id)->where('sender_id', '!=', $me)->whereNull('deleted_at')
            ->when($last, fn ($q) => $q->where('id', '>', $last))->count();
    }

    private function head(object $c, string $me, ?User $u = null): array
    {
        $oid = self::other($c, $me);
        $u ??= User::find($oid);
        $friends = $this->social->areFriends($me, $oid);

        return ['id' => $c->id, 'user' => $u ? $this->social->card($u) : ['id' => $oid, 'name' => 'Người dùng', 'avatar_url' => null],
            'read_only' => ! $friends, 'is_online' => $friends && $u ? SocialService::isOnline($u->last_active_at) : null,
            'other_last_read_id' => DB::table('conversation_members')->where(['conversation_id' => $c->id, 'user_id' => $oid])->value('last_read_id')];
    }

    /** SCR-19: hội thoại có tin nhắn, mới nhất trước. Tìm theo tên hoặc email người kia (không tìm nội dung — ý 2). */
    public function index(Request $r): JsonResponse
    {
        $me = $this->user($r)['id'];
        $d = Input::validate($r->query(), ['q' => 'nullable|string|max:100']);
        $rows = DB::table('conversations')->where(fn ($w) => $w->where('user_a', $me)->orWhere('user_b', $me))->whereNotNull('last_message_at')
            ->orderByDesc('last_message_at')->limit(200)->get();
        $users = User::query()->whereIn('id', $rows->map(fn ($c) => self::other($c, $me)))->get()->keyBy('id');
        if ($s = mb_strtolower(trim($d['q'] ?? ''))) {
            $rows = $rows->filter(function ($c) use ($users, $me, $s) {
                $u = $users->get(self::other($c, $me));

                return $u && (str_contains(mb_strtolower(SocialService::name($u)), $s) || mb_strtolower($u->email) === $s);
            })->values();
        }
        $last = DB::table('messages')->whereIn('id', $rows->pluck('last_message_id')->filter())->get()->keyBy('id');

        return response()->json(['data' => $rows->map(fn ($c) => $this->head($c, $me, $users->get(self::other($c, $me))) + [
            'last_message' => $this->preview($last->get($c->last_message_id), $me), 'last_message_at' => Time::iso($c->last_message_at), 'unread_count' => $this->unread($c, $me),
        ])->values()]);
    }

    /** Mở (hoặc tạo) hội thoại 1-1. Chưa là bạn → 403 NOT_FRIENDS; hội thoại cũ sau khi hủy kết bạn vẫn mở được (chỉ đọc). */
    public function open(Request $r): JsonResponse
    {
        $me = $this->user($r)['id'];
        $d = Input::validate($r->all(), ['user_id' => 'required|string|max:26']);
        [$a, $b] = SocialService::pair($me, $d['user_id']);
        $c = DB::table('conversations')->where(['user_a' => $a, 'user_b' => $b])->first();
        if (! $c) {
            if ($d['user_id'] === $me || ! $this->social->areFriends($me, $d['user_id'])) {
                throw new ApiError(403, 'NOT_FRIENDS', 'Chỉ nhắn tin được với bạn bè');
            }
            $id = Crypto::newId();
            try {
                DB::transaction(function () use ($id, $a, $b) {
                    DB::table('conversations')->insert(['id' => $id, 'user_a' => $a, 'user_b' => $b, 'created_at' => Time::db()]);
                    DB::table('conversation_members')->insert([['conversation_id' => $id, 'user_id' => $a], ['conversation_id' => $id, 'user_id' => $b]]);
                });
            } catch (UniqueConstraintViolationException) {
            }
            $c = DB::table('conversations')->where(['user_a' => $a, 'user_b' => $b])->first();
        }

        return response()->json($this->head($c, $me));
    }

    public function show(Request $r, string $id): JsonResponse
    {
        $me = $this->user($r)['id'];

        return response()->json($this->head($this->conv($id, $me), $me));
    }

    private function row(object $m, string $me): array
    {
        $att = null;
        if (! $m->deleted_at && $m->attachment_upload_id && ($u = Upload::find($m->attachment_upload_id))) {
            $att = ['name' => $u->original_name, 'size' => $u->size, 'mime' => $u->mime, 'url' => $this->storage->signedUrl($u->storage_key, $u->mime, 3600)['url']];
        }

        return ['id' => $m->id, 'conversation_id' => $m->conversation_id, 'sender_id' => $m->sender_id, 'mine' => $m->sender_id === $me, 'client_message_id' => $m->client_message_id,
            'body' => $m->deleted_at ? null : self::plain($m->body_enc), 'attachment' => $att, 'deleted' => (bool) $m->deleted_at, 'created_at' => Time::iso($m->created_at)];
    }

    /** Tin nhắn, mới nhất trước; "before" = id tin cũ nhất đang có (ULID tăng dần). */
    public function messages(Request $r, string $id): JsonResponse
    {
        $me = $this->user($r)['id'];
        $c = $this->conv($id, $me);
        $d = Input::validate($r->query(), ['before' => 'nullable|string|max:26', 'after' => 'nullable|string|max:26']);
        $limit = Input::int($r->query('limit'), 50, 1, 100);
        $rows = DB::table('messages')->where('conversation_id', $c->id)
            ->when($d['before'] ?? null, fn ($q, $b) => $q->where('id', '<', $b))->when($d['after'] ?? null, fn ($q, $a) => $q->where('id', '>', $a))
            ->orderByDesc('id')->limit($limit + 1)->get();

        return response()->json(['data' => $rows->take($limit)->map(fn ($m) => $this->row($m, $me))->values(), 'has_more' => $rows->count() > $limit,
            'other_last_read_id' => DB::table('conversation_members')->where(['conversation_id' => $c->id, 'user_id' => self::other($c, $me)])->value('last_read_id')]);
    }

    /** Gửi tin (≤ 2000 ký tự, hoặc kèm 1 tệp); client_message_id chống gửi trùng khi "Gửi lại". 20 tin / 10 giây. */
    public function send(Request $r, string $id): JsonResponse
    {
        $me = $this->user($r)['id'];
        $c = $this->conv($id, $me);
        $d = Input::validate($r->all(), ['client_message_id' => ['required', 'string', 'max:64', 'regex:/^[A-Za-z0-9_-]+$/'], 'body' => 'nullable|string|max:2000', 'attachment_upload_id' => 'nullable|string|max:26'],
            ['body.max' => 'Tin nhắn tối đa 2000 ký tự']);
        $body = trim(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', (string) ($d['body'] ?? '')));
        if ($body === '' && empty($d['attachment_upload_id'])) {
            throw ApiError::validation(['body' => 'Vui lòng nhập tin nhắn']);
        }
        $oid = self::other($c, $me);
        if (! $this->social->areFriends($me, $oid)) {
            throw new ApiError(403, 'CONVERSATION_READ_ONLY', 'Hai bạn không còn là bạn bè nên không thể gửi tin nhắn');
        }
        $dup = DB::table('messages')->where(['sender_id' => $me, 'client_message_id' => $d['client_message_id']])->first();
        if ($dup) {
            return response()->json($this->row($dup, $me));
        }
        $this->rl->consume("msg:$me", 20, 10, 'Bạn gửi tin quá nhanh. Vui lòng chờ vài giây.');
        $upload = ! empty($d['attachment_upload_id']) ? $this->uploads->own($me, $d['attachment_upload_id'], 'MESSAGE_FILE') : null;
        $mid = Crypto::newId();
        $now = Time::db();
        try {
            DB::transaction(function () use ($mid, $c, $me, $d, $body, $upload, $now) {
                DB::table('messages')->insert(['id' => $mid, 'conversation_id' => $c->id, 'sender_id' => $me, 'client_message_id' => $d['client_message_id'],
                    'body_enc' => $body === '' ? null : Crypt::encryptString($body), 'attachment_upload_id' => $upload?->id, 'created_at' => $now]);
                DB::table('conversations')->where('id', $c->id)->update(['last_message_id' => $mid, 'last_message_at' => $now]);
                DB::table('conversation_members')->where(['conversation_id' => $c->id, 'user_id' => $me])->update(['last_read_id' => $mid, 'last_read_at' => $now]);
            });
        } catch (UniqueConstraintViolationException) {
            return response()->json($this->row(DB::table('messages')->where(['sender_id' => $me, 'client_message_id' => $d['client_message_id']])->first(), $me));
        }
        $m = DB::table('messages')->where('id', $mid)->first();
        Realtime::push($oid, 'message.new', $this->row($m, $oid));
        Realtime::push($me, 'message.new', $this->row($m, $me));
        $text = $body !== '' ? $body : ($upload && str_starts_with($upload->mime, 'image/') ? '[Ảnh]' : '[Tệp]');
        NotificationService::notify($oid, 'MESSAGE_RECEIVED', 'Tin nhắn mới từ '.NotificationService::nameOf($me).': "'.NotificationService::quote($text).'"', "/tin-nhan/{$c->id}/", $me, "conv:{$c->id}");

        return response()->json($this->row($m, $me), 201);
    }

    /** Đánh dấu đã đọc tới một tin → "Đã xem ✓✓" ở máy người kia. */
    public function read(Request $r, string $id): JsonResponse
    {
        $me = $this->user($r)['id'];
        $c = $this->conv($id, $me);
        $d = Input::validate($r->all(), ['last_read_message_id' => 'required|string|max:26']);
        DB::table('messages')->where(['id' => $d['last_read_message_id'], 'conversation_id' => $c->id])->exists() ?: throw ApiError::notFound();
        $cur = DB::table('conversation_members')->where(['conversation_id' => $c->id, 'user_id' => $me])->value('last_read_id');
        if (! $cur || strcmp($d['last_read_message_id'], $cur) > 0) {
            DB::table('conversation_members')->where(['conversation_id' => $c->id, 'user_id' => $me])->update(['last_read_id' => $d['last_read_message_id'], 'last_read_at' => Time::db()]);
            Realtime::push(self::other($c, $me), 'message.read', ['conversation_id' => $c->id, 'last_read_id' => $d['last_read_message_id']]);
        }
        DB::table('notifications')->where(['user_id' => $me, 'group_key' => "conv:{$c->id}"])->whereNull('read_at')->update(['read_at' => Time::db()]);

        return response()->json(['last_read_id' => max((string) $cur, $d['last_read_message_id'])]);
    }

    /** Thu hồi tin của mình: xóa nội dung và tệp đính kèm, hiển thị "Tin nhắn đã bị thu hồi". */
    public function destroy(Request $r, string $id): Response
    {
        $me = $this->user($r)['id'];
        $m = DB::table('messages')->where('id', $id)->first();
        if (! $m || $m->sender_id !== $me) {
            throw ApiError::notFound();
        }
        if (! $m->deleted_at) {
            DB::table('messages')->where('id', $id)->update(['deleted_at' => Time::db(), 'body_enc' => null, 'attachment_upload_id' => null]);
            $c = DB::table('conversations')->where('id', $m->conversation_id)->first();
            Realtime::push([$c->user_a, $c->user_b], 'message.deleted', ['id' => $id, 'conversation_id' => $c->id]);
        }

        return response()->noContent();
    }

    /** Số trên biểu tượng tin nhắn (hội thoại có tin chưa đọc) và chuông (thông báo chưa đọc). */
    public function badges(Request $r): JsonResponse
    {
        $me = $this->user($r)['id'];
        $convs = DB::table('conversations')->where(fn ($w) => $w->where('user_a', $me)->orWhere('user_b', $me))->whereNotNull('last_message_at')->get();

        return response()->json(['messages' => $convs->filter(fn ($c) => $this->unread($c, $me) > 0)->count(),
            'notifications' => DB::table('notifications')->where('user_id', $me)->whereNull('read_at')->count()]);
    }
}
