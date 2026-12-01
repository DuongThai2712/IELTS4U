<?php

namespace App\Support;

use ZipArchive;

/** Đọc chữ trong tệp DOCX (word/document.xml), giữ ngắt đoạn. */
final class Docx
{
    public static function text(string $buf): string
    {
        $tmp = tempnam(sys_get_temp_dir(), 'dx');
        file_put_contents($tmp, $buf);
        $zip = new ZipArchive;
        $xml = $zip->open($tmp) === true ? (string) $zip->getFromName('word/document.xml') : '';
        if ($xml !== '') {
            $zip->close();
        }
        @unlink($tmp);
        $xml = preg_replace(['/<w:tab[^>]*\/>/', '/<w:br[^>]*\/>/', '/<\/w:p>/'], ["\t", "\n", "\n"], $xml);

        return trim(html_entity_decode(strip_tags($xml), ENT_QUOTES | ENT_XML1));
    }
}
