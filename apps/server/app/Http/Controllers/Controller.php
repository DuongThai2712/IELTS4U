<?php

namespace App\Http\Controllers;

use App\Support\ApiError;
use Illuminate\Http\Request;

/** Controller chung (tầng Presentation): đọc người dùng hiện tại, IP, và trả JSON. */
abstract class Controller
{
    /** @return array{id:string,sid:string,role:string} */
    protected function user(Request $r): array
    {
        return $r->attributes->get('auth') ?? throw ApiError::unauthenticated();
    }

    protected function ip(Request $r): string
    {
        return $r->ip() ?? '0.0.0.0';
    }
}
