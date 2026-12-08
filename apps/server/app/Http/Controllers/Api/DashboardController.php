<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Analytics\DashboardService;
use App\Services\Analytics\Period;
use App\Support\Input;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** SCR24 · Dashboard tiến độ (docs/02 mục 5.3). */
class DashboardController extends Controller
{
    public function __construct(private DashboardService $svc) {}

    public function show(Request $r): JsonResponse
    {
        $d = Input::validate($r->query(), [
            'skill' => 'nullable|in:ALL,LISTENING,READING,WRITING,SPEAKING',
            'range' => 'nullable|in:7d,30d,90d',
            'chart_range' => 'nullable|in:7d,30d,90d',
        ]);

        return response()->json($this->svc->build($this->user($r)['id'], $d['skill'] ?? 'ALL', Period::fromInput($d['range'] ?? '30d'), Period::fromInput($d['chart_range'] ?? '7d')));
    }
}
