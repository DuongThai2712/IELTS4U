<?php

namespace App\Support;

use Illuminate\Support\Facades\Validator;

/**
 * Kiểm tra dữ liệu vào; lỗi trả về theo từng ô (details.fields), mỗi ô một thông báo tiếng Việt.
 * Tương đương hàm parse() của bản trước.
 */
final class Input
{
    private const DEFAULTS = [
        'required' => 'Vui lòng nhập thông tin này',
        'required_without' => 'Vui lòng nhập thông tin này',
        'present' => 'Vui lòng nhập thông tin này',
        'email' => 'Email không đúng định dạng',
        'max' => 'Vượt quá độ dài cho phép',
        'min' => 'Chưa đủ độ dài tối thiểu',
        'between' => 'Giá trị ngoài khoảng cho phép',
        'in' => 'Giá trị không hợp lệ',
        'integer' => 'Phải là số nguyên',
        'numeric' => 'Phải là số',
        'string' => 'Giá trị không hợp lệ',
        'array' => 'Giá trị không hợp lệ',
        'list' => 'Giá trị không hợp lệ',
        'boolean' => 'Giá trị không hợp lệ',
        'accepted' => 'Giá trị không hợp lệ',
        'date_format' => 'Ngày không hợp lệ',
        'date' => 'Ngày không hợp lệ',
        'regex' => 'Giá trị không hợp lệ',
        'same' => 'Giá trị không khớp',
        'distinct' => 'Giá trị bị trùng',
        'nullable' => 'Giá trị không hợp lệ',
    ];

    /** @return array<string, mixed> dữ liệu đã kiểm tra */
    public static function validate(array $data, array $rules, array $messages = []): array
    {
        $v = Validator::make($data, $rules, $messages + self::DEFAULTS);
        if ($v->fails()) {
            $fields = [];
            foreach ($v->errors()->messages() as $key => $list) {
                $fields[$key] ??= $list[0];
            }
            throw ApiError::validation($fields);
        }

        return $v->validated();
    }

    /** Lấy số nguyên trong khoảng, sai/thiếu thì dùng mặc định (dùng cho tham số phân trang). */
    public static function int(mixed $v, int $default, int $min, int $max): int
    {
        if ($v === null || $v === '') {
            return $default;
        }
        if (! is_numeric($v) || (int) $v != $v || $v < $min || $v > $max) {
            throw ApiError::validation(['_' => 'Tham số không hợp lệ']);
        }

        return (int) $v;
    }
}
