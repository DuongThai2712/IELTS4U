<?php

namespace App\Services\Ai;

use RuntimeException;

/** Lỗi không nên thử lại (thiếu khóa, cấu hình sai, mô hình từ chối nội dung). */
class PermanentAiError extends RuntimeException {}
