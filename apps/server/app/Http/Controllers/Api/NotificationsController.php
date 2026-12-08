<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\Social\NotificationService;
use App\Services\Social\SocialService;
use App\Support\ApiError;
use App\Support\Input;
use App\Support\Time;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

/** Màn Thông báo (118:1085) — docs/02 mục 9.4, docs/15 ý 11–12. */
class NotificationsController extends Controller
{
    public function __construct(private SocialService $social) {}

    public function index(Request $r): JsonResponse
    {
        $me = $this->user($r)['id'];
        $d = Input::validate($r->query(), ['cursor' => 'nullable|string|max:60', 'unread_only' => 'nullable|in:0,1,true,false']);
        $limit = Input::int($r->query('limit'), 20, 1, 50);
        $q = DB::table('notifications')->where('user_id', $me)->when(in_array($d['unread_only'] ?? '0', ['1', 'true'], true), fn ($b) => $b->whereNull('read_at'));
        // Con trỏ "created_at|id" của dòng cuối trang trước.
        if ($c = $d['cursor'] ?? null) {
            [$at, $id] = array_pad(explode('|', $c, 2), 2, '');
            $q->where(fn ($w) => $w->where('created_at', '<', $at)->orWhere(fn ($x) => $x->where('created_at', $at)->where('id', '<', $id)));
        }
        $rows = $q->orderByDesc('created_at')->orderByDesc('id')->limit($limit + 1)->get();
        $page = $rows->take($limit);
        $actors = User::query()->whereIn('id', $page->pluck('actor_id')->filter())->get()->keyBy('id');
        $last = $page->last();

        return response()->json([
            'data' => $page->map(function ($n) use ($actors) {
                $data = json_decode((string) $n->data, true) ?: [];
                $a = $n->actor_id ? $actors->get($n->actor_id) : null;

                return ['id' => $n->id, 'type' => $n->type, 'text' => NotificationService::text($n), 'link' => $data['link'] ?? null,
                    'actor' => $a ? $this->social->card($a) : null, 'read' => (bool) $n->read_at, 'created_at' => Time::iso($n->created_at)];
            })->values(),
            'meta' => ['unread_count' => DB::table('notifications')->where('user_id', $me)->whereNull('read_at')->count(),
                'next_cursor' => $rows->count() > $limit && $last ? Time::db(CarbonImmutable::parse($last->created_at, 'UTC')).'|'.$last->id : null],
        ]);
    }

    public function read(Request $r, string $id): Response
    {
        DB::table('notifications')->where(['id' => $id, 'user_id' => $this->user($r)['id']])->exists() ?: throw ApiError::notFound();
        DB::table('notifications')->where('id', $id)->whereNull('read_at')->update(['read_at' => Time::db()]);

        return response()->noContent();
    }

    public function readAll(Request $r): Response
    {
        DB::table('notifications')->where('user_id', $this->user($r)['id'])->whereNull('read_at')->update(['read_at' => Time::db()]);

        return response()->noContent();
    }
}
