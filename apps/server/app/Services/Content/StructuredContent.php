<?php

namespace App\Services\Content;

use App\Support\ApiError;
use App\Support\Input;

/**
 * Đề / câu hỏi có cấu trúc (docs/02 mục 4.1, 6.3) dạng JSON:
 * { source, sections: [ { skill, duration_minutes, audio_upload_id?, parts: [ { title, stimulus: { passage?, prompt?,
 *   image_upload_id?, cueCard? }, timing?, groups: [ { instructions, type, options?, questions: [ { number, prompt,
 *   options?, answer_key?, word_limit?, ai_confidence? } ] } ] } ] } ] }
 */
final class StructuredContent
{
    public const TYPES = ['MCQ_SINGLE', 'MCQ_MULTI', 'TFNG', 'YNNG', 'MATCHING', 'MATCHING_HEADINGS', 'FORM_COMPLETION', 'SENTENCE_COMPLETION', 'SHORT_ANSWER', 'LABELLING', 'WRITING_TASK', 'SPEAKING_QUESTION'];

    public const SOURCES = ['CAMBRIDGE_IELTS', 'CAMBRIDGE_PRACTICE_PLUS', 'IELTS_TRAINER', 'ACTUAL_TEST'];

    /** Thời lượng chuẩn (phút) theo kỹ năng. */
    public const DURATION = ['LISTENING' => 32, 'READING' => 60, 'WRITING' => 60, 'SPEAKING' => 13];

    /** Kiểm tra hình dạng (không kiểm tra độ đầy đủ). Trả về dữ liệu đã chuẩn hóa. */
    public static function validate(mixed $sc): array
    {
        if (! is_array($sc)) {
            throw ApiError::validation(['structured_content' => 'Cấu trúc đề không hợp lệ']);
        }
        $d = Input::validate(['structured_content' => $sc], [
            'structured_content.source' => 'nullable|in:'.implode(',', self::SOURCES),
            'structured_content.sections' => 'required|array|min:1|max:4',
            'structured_content.sections.*.skill' => 'required|in:LISTENING,READING,WRITING,SPEAKING|distinct',
            'structured_content.sections.*.duration_minutes' => 'nullable|integer|min:1|max:180',
            'structured_content.sections.*.audio_upload_id' => 'nullable|string|max:26',
            'structured_content.sections.*.parts' => 'required|array|min:1|max:6',
            'structured_content.sections.*.parts.*.title' => 'required|string|max:200',
            'structured_content.sections.*.parts.*.stimulus' => 'nullable|array',
            'structured_content.sections.*.parts.*.stimulus.passage' => 'nullable|string|max:30000',
            'structured_content.sections.*.parts.*.stimulus.prompt' => 'nullable|string|max:5000',
            'structured_content.sections.*.parts.*.stimulus.image_upload_id' => 'nullable|string|max:26',
            'structured_content.sections.*.parts.*.stimulus.cueCard' => 'nullable|array',
            'structured_content.sections.*.parts.*.stimulus.cueCard.topic' => 'nullable|string|max:500',
            'structured_content.sections.*.parts.*.stimulus.cueCard.points' => 'nullable|array|max:8',
            'structured_content.sections.*.parts.*.stimulus.cueCard.points.*' => 'string|max:300',
            'structured_content.sections.*.parts.*.timing' => 'nullable|array',
            'structured_content.sections.*.parts.*.timing.prepSeconds' => 'nullable|integer|min:0|max:600',
            'structured_content.sections.*.parts.*.timing.answerSeconds' => 'nullable|integer|min:0|max:600',
            'structured_content.sections.*.parts.*.groups' => 'present|array|max:20',
            'structured_content.sections.*.parts.*.groups.*.instructions' => 'required|string|max:2000',
            'structured_content.sections.*.parts.*.groups.*.type' => 'required|in:'.implode(',', self::TYPES),
            'structured_content.sections.*.parts.*.groups.*.options' => 'nullable|array|max:20',
            'structured_content.sections.*.parts.*.groups.*.options.*' => 'string|max:500',
            'structured_content.sections.*.parts.*.groups.*.questions' => 'present|array|max:60',
            'structured_content.sections.*.parts.*.groups.*.questions.*.number' => 'required|integer|min:1|max:100',
            'structured_content.sections.*.parts.*.groups.*.questions.*.prompt' => 'present|nullable|string|max:3000',
            'structured_content.sections.*.parts.*.groups.*.questions.*.options' => 'nullable|array|max:20',
            'structured_content.sections.*.parts.*.groups.*.questions.*.options.*' => 'string|max:500',
            'structured_content.sections.*.parts.*.groups.*.questions.*.answer_key' => 'nullable|array',
            'structured_content.sections.*.parts.*.groups.*.questions.*.answer_key.accept' => 'nullable|array|max:10',
            'structured_content.sections.*.parts.*.groups.*.questions.*.answer_key.accept.*' => 'string|max:200',
            'structured_content.sections.*.parts.*.groups.*.questions.*.answer_key.choice' => 'nullable|string|max:200',
            'structured_content.sections.*.parts.*.groups.*.questions.*.answer_key.choices' => 'nullable|array|max:10',
            'structured_content.sections.*.parts.*.groups.*.questions.*.answer_key.choices.*' => 'string|max:200',
            'structured_content.sections.*.parts.*.groups.*.questions.*.word_limit' => 'nullable|integer|min:1|max:10',
            'structured_content.sections.*.parts.*.groups.*.questions.*.ai_confidence' => 'nullable|numeric|min:0|max:1',
        ]);

        return $d['structured_content'];
    }

    private static function hasKey(?array $k): bool
    {
        return $k && (! empty($k['accept']) || (isset($k['choice']) && $k['choice'] !== '') || ! empty($k['choices']));
    }

    /**
     * Kiểm tra trước khi duyệt (mục 6.3; khung "Kiểm tra trước khi duyệt" ở SCR38). Trả danh sách mục
     * [key, ok, label]. EXAM cần: Nghe/Đọc đủ 40 câu, mọi câu có đáp án, Nghe có audio, Viết/Nói có đề bài.
     * QUESTION cần: mọi câu có đáp án.
     */
    public static function checks(string $type, ?array $sc): array
    {
        if (! $sc || empty($sc['sections'])) {
            return [['structure', false, 'Chưa có đề có cấu trúc']];
        }
        $out = [];
        foreach ($sc['sections'] as $s) {
            $qs = [];
            foreach ($s['parts'] as $p) {
                foreach ($p['groups'] ?? [] as $g) {
                    foreach ($g['questions'] ?? [] as $q) {
                        $qs[] = [$g['type'], $q];
                    }
                }
            }
            $skill = $s['skill'];
            if (in_array($skill, ['LISTENING', 'READING'], true)) {
                $n = count($qs);
                $keyed = count(array_filter($qs, fn ($x) => self::hasKey($x[1]['answer_key'] ?? null)));
                if ($type === 'EXAM') {
                    $out[] = ["$skill.count", $n === 40, "$skill: đủ $n/40 câu"];
                }
                $out[] = ["$skill.keys", $n > 0 && $keyed === $n, "$skill: $keyed/$n câu có đáp án"];
                $low = count(array_filter($qs, fn ($x) => isset($x[1]['ai_confidence']) && $x[1]['ai_confidence'] < 0.8));
                if ($low) {
                    $out[] = ["$skill.ai", false, "$skill: $low câu AI tin cậy thấp chưa xác nhận"];
                }
                if ($skill === 'LISTENING' && $type === 'EXAM') {
                    $out[] = ['LISTENING.audio', ! empty($s['audio_upload_id']), 'Listening có tệp audio'];
                }
            } elseif ($skill === 'WRITING') {
                $ok = count(array_filter($s['parts'], fn ($p) => trim($p['stimulus']['prompt'] ?? '') !== '')) === count($s['parts']);
                $out[] = ['WRITING.prompt', $ok, 'Writing: mọi task có đề bài'];
            } else {
                $ok = count($qs) > 0 && ! array_filter($qs, fn ($x) => trim((string) ($x[1]['prompt'] ?? '')) === '');
                $out[] = ['SPEAKING.questions', $ok, 'Speaking: có câu hỏi cho mọi part'];
            }
            foreach ($s['parts'] as $p) {
                foreach ($p['groups'] ?? [] as $g) {
                    if (trim($g['instructions'] ?? '') === '') {
                        $out[] = ["$skill.instructions", false, 'Có yêu cầu đề bài cho mọi nhóm câu'];
                        break 2;
                    }
                }
            }
        }

        return $out;
    }

    public static function complete(string $type, ?array $sc): bool
    {
        return ! array_filter(self::checks($type, $sc), fn ($c) => ! $c[1]);
    }
}
