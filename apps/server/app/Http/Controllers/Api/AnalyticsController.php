<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Analytics\ActivityService;
use App\Services\RateLimitService;
use App\Support\Input;
use App\Support\Ip;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * Beacon "lượt truy cập" (docs/02 mục 8): {client_id, events:[{type: PAGE_VIEW, path, ts}]}.
 * Không cần đăng nhập, không lưu thông tin cá nhân (chỉ mã ngẫu nhiên của trình duyệt), tối đa 20 sự kiện/lần.
 */
class AnalyticsController extends Controller
{
    public function __construct(private ActivityService $activity, private RateLimitService $rl) {}

    public function events(Request $r): Response
    {
        $d = Input::validate($r->all(), [
            'client_id' => ['required', 'string', 'regex:/^[a-f0-9]{32}$/'],
            'events' => 'required|array|min:1|max:20',
            'events.*.type' => 'required|in:PAGE_VIEW',
            'events.*.path' => 'required|string|max:200',
        ]);
        $this->rl->consume('beacon:'.Ip::bucket($this->ip($r)), 120, 60);
        $this->activity->pageViews($d['client_id'], count($d['events']));

        return response()->noContent();
    }
}
