<?php

namespace App\Support;

use OpenSpout\Common\Entity\Row;
use OpenSpout\Writer\XLSX\Writer;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/** Xuất Excel (.xlsx) nhiều trang tính; chặn chèn công thức (formula injection) ở mọi ô chữ. */
final class Xlsx
{
    public static function safe(mixed $v): mixed
    {
        return is_string($v) && preg_match('/^[=+\-@\t\r]/', $v) ? "'$v" : $v;
    }

    /** @param array<string, array{0: list<string>, 1: iterable<list<mixed>>}> $sheets tên trang → [tiêu đề cột, các dòng] */
    public static function download(string $filename, array $sheets): BinaryFileResponse
    {
        $tmp = tempnam(sys_get_temp_dir(), 'xlsx');
        $w = new Writer;
        $w->openToFile($tmp);
        $first = true;
        foreach ($sheets as $name => [$head, $rows]) {
            if (! $first) {
                $w->addNewSheetAndMakeItCurrent();
            }
            $first = false;
            $w->getCurrentSheet()->setName(mb_substr($name, 0, 31));
            $w->addRow(Row::fromValues($head));
            foreach ($rows as $row) {
                $w->addRow(Row::fromValues(array_map(fn ($v) => self::safe($v ?? ''), $row)));
            }
        }
        $w->close();

        return response()->download($tmp, $filename, ['Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])->deleteFileAfterSend();
    }
}
