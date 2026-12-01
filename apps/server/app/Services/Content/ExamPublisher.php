<?php

namespace App\Services\Content;

use App\Models\Exam;
use App\Models\ExamPart;
use App\Models\ExamSection;
use App\Models\Question;
use App\Models\QuestionGroup;
use App\Models\Upload;
use App\Support\ApiError;
use App\Support\Crypto;
use App\Support\Time;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * Chuyển đề có cấu trúc thành đề làm bài được (bảng exams…questions). Dùng khi duyệt tài liệu EXAM
 * và khi nhập bộ đề do chủ dự án cung cấp (lệnh ielts:import-exam).
 */
class ExamPublisher
{
    /** @param array $sc structured_content đã kiểm tra; trả id đề mới */
    public function publish(array $sc, string $title, ?CarbonImmutable $publishAt = null, ?string $coverKey = null, ?string $id = null): string
    {
        $id ??= Crypto::newId();
        $mediaKey = function (?string $uploadId): ?string {
            if (! $uploadId) {
                return null;
            }
            $u = Upload::find($uploadId) ?? throw ApiError::validation(['structured_content' => "Tệp $uploadId không tồn tại"]);
            if (! $u->referenced_at) {
                $u->update(['referenced_at' => Time::now()]);
            }

            return $u->storage_key;
        };

        DB::transaction(function () use ($sc, $title, $publishAt, $coverKey, $id, $mediaKey) {
            $now = Time::now();
            Exam::create(['id' => $id, 'title' => mb_substr($title, 0, 200), 'source' => $sc['source'] ?? 'ACTUAL_TEST', 'status' => 'PUBLISHED',
                'published_at' => $publishAt ?? $now, 'cover_key' => $coverKey, 'created_at' => $now, 'updated_at' => $now]);
            foreach ($sc['sections'] as $s) {
                $sid = Crypto::newId();
                ExamSection::create(['id' => $sid, 'exam_id' => $id, 'skill' => $s['skill'], 'duration_minutes' => $s['duration_minutes'] ?? StructuredContent::DURATION[$s['skill']], 'audio_key' => $mediaKey($s['audio_upload_id'] ?? null)]);
                foreach (array_values($s['parts']) as $pi => $p) {
                    $pid = Crypto::newId();
                    $st = array_filter([
                        'passage' => $p['stimulus']['passage'] ?? null,
                        'prompt' => $p['stimulus']['prompt'] ?? null,
                        'imageKey' => $mediaKey($p['stimulus']['image_upload_id'] ?? null),
                        'cueCard' => $p['stimulus']['cueCard'] ?? null,
                    ], fn ($v) => $v !== null && $v !== '');
                    ExamPart::create(['id' => $pid, 'section_id' => $sid, 'order' => $pi + 1, 'title' => $p['title'], 'stimulus' => (object) $st, 'timing' => $p['timing'] ?? null]);
                    $groups = $p['groups'] ?? [];
                    if (! $groups && in_array($s['skill'], ['WRITING'], true)) {
                        $groups = [['instructions' => '', 'type' => 'WRITING_TASK', 'questions' => []]];
                    }
                    foreach (array_values($groups) as $gi => $g) {
                        $gid = Crypto::newId();
                        QuestionGroup::create(['id' => $gid, 'part_id' => $pid, 'order' => $gi + 1, 'instructions' => $g['instructions'] ?? '', 'type' => $g['type'], 'options' => $g['options'] ?? null]);
                        foreach ($g['questions'] ?? [] as $q) {
                            Question::create(['id' => Crypto::newId(), 'group_id' => $gid, 'number' => $q['number'], 'prompt' => $q['prompt'] ?? '',
                                'options' => $q['options'] ?? null, 'answer_key' => $q['answer_key'] ?? null, 'word_limit' => $q['word_limit'] ?? null]);
                        }
                    }
                }
            }
        });

        return $id;
    }
}
