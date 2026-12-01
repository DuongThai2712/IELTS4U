<?php

namespace Tests\Feature;

use App\Models\Attempt;
use App\Models\AttemptAnswer;
use App\Models\Exam;
use App\Models\ExamPart;
use App\Models\ExamSection;
use App\Models\Question;
use App\Models\QuestionGroup;
use App\Services\Exams\AttemptsService;
use App\Support\Time;
use Illuminate\Http\UploadedFile;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** Kiểm thử đầu-cuối Module 1 + A-IELTS (docs/02 mục 1.6, 4, 10). AI chạy chế độ giả lập (AI_FAKE=true), không gọi dịch vụ ngoài. */
class Module1Test extends TestCase
{
    private const EXAM = 'EXAM_TEST_1';

    private static bool $seeded = false;

    protected function setUp(): void
    {
        parent::setUp();
        if (! self::$seeded) {
            $this->seedExam();
            self::$seeded = true;
        }
    }

    /** Đề kỹ thuật nhỏ cho kiểm thử (không phải nội dung đề thật). */
    private function seedExam(): void
    {
        $id = self::EXAM;
        Exam::query()->where('id', $id)->delete();
        Exam::create(['id' => $id, 'title' => 'Đề kiểm thử 1', 'source' => 'ACTUAL_TEST', 'status' => 'PUBLISHED', 'published_at' => Time::now(), 'created_at' => Time::now(), 'updated_at' => Time::now()]);
        foreach ([['LISTENING', 32], ['READING', 60], ['WRITING', 60], ['SPEAKING', 13]] as [$skill, $dur]) {
            ExamSection::create(['id' => "S_$skill", 'exam_id' => $id, 'skill' => $skill, 'duration_minutes' => $dur]);
        }
        $part = fn ($pid, $sec, $order, $title, $stim = [], $timing = null) => ExamPart::create(['id' => $pid, 'section_id' => $sec, 'order' => $order, 'title' => $title, 'stimulus' => (object) $stim, 'timing' => $timing]);
        $group = fn ($gid, $pid, $ins, $type) => QuestionGroup::create(['id' => $gid, 'part_id' => $pid, 'order' => 1, 'instructions' => $ins, 'type' => $type]);
        $q = fn ($n, $gid, $key, $extra = []) => Question::create(['id' => "{$gid}_Q$n", 'group_id' => $gid, 'number' => $n, 'prompt' => "Question $n", 'answer_key' => $key] + $extra);
        $part('P_L1', 'S_LISTENING', 1, 'Part 1');
        $part('P_L2', 'S_LISTENING', 2, 'Part 2');
        $group('G_L1', 'P_L1', 'Write ONE WORD ONLY', 'FORM_COMPLETION');
        $q(1, 'G_L1', ['accept' => ['library', 'the library']], ['word_limit' => 1]);
        $q(2, 'G_L1', ['accept' => ['Monday']], ['word_limit' => 1]);
        $group('G_L2', 'P_L2', 'Choose A, B or C', 'MCQ_SINGLE');
        $q(3, 'G_L2', ['choice' => 'B'], ['options' => ['A', 'B', 'C']]);
        $part('P_R1', 'S_READING', 1, 'Passage 1', ['passage' => 'Text']);
        $group('G_R1', 'P_R1', 'TRUE / FALSE / NOT GIVEN', 'TFNG');
        $q(1, 'G_R1', ['choice' => 'TRUE']);
        $q(2, 'G_R1', ['choice' => 'NOT GIVEN']);
        foreach ([1, 2] as $n) {
            $part("P_W$n", 'S_WRITING', $n, "Task $n", ['prompt' => "Write about topic $n."]);
            $group("G_W$n", "P_W$n", 'Write', 'WRITING_TASK');
        }
        foreach ([1, 2, 3] as $n) {
            $part("P_S$n", 'S_SPEAKING', $n, "Part $n", [], ['prepSeconds' => $n === 2 ? 60 : 0, 'answerSeconds' => $n === 2 ? 120 : 30]);
            $group("G_S$n", "P_S$n", 'Answer', 'SPEAKING_QUESTION');
            $q(1, "G_S$n", null);
        }
    }

    private function user(string $email): string
    {
        $this->registerVerified($email, 'Học Viên');

        return $this->token($email);
    }

    private function upload(string $token, string $purpose, string $content, string $name): TestResponse
    {
        $this->flushHeaders();

        return $this->call('POST', '/api/v1/uploads', ['purpose' => $purpose], [], ['file' => UploadedFile::fake()->createWithContent($name, $content)], ['REMOTE_ADDR' => '10.9.9.9', 'HTTP_AUTHORIZATION' => "Bearer $token", 'HTTP_ACCEPT' => 'application/json']);
    }

    private static function png(int $w, int $h, string $extraChunk = ''): string
    {
        $im = imagecreatetruecolor($w, $h);
        imagefill($im, 0, 0, imagecolorallocate($im, 240, 240, 240));
        ob_start();
        imagepng($im);
        $png = (string) ob_get_clean();
        if ($extraChunk === '') {
            return $png;
        }
        // Chèn một chunk tEXt ngay sau IHDR (giả lập siêu dữ liệu ẩn trong ảnh).
        $data = "Comment\0".$extraChunk;
        $chunk = pack('N', strlen($data)).'tEXt'.$data.pack('N', crc32('tEXt'.$data));

        return substr($png, 0, 33).$chunk.substr($png, 33);
    }

    public function test_tai_tep_kiem_tra_noi_dung_ma_hoa_lai_anh_chi_chu_tep_lay_url(): void
    {
        $a = $this->user('up1@test.vn');
        $b = $this->user('up2@test.vn');
        $this->upload($a, 'handwriting', 'not an image at all', 'x.png')->assertStatus(415);
        $ok = $this->upload($a, 'handwriting', self::png(20, 20, 'secret-location'), 'page.png')->assertStatus(201);
        $u = $this->api('GET', '/files/'.$ok->json('upload_id').'/url', ['token' => $a])->assertStatus(200);
        $raw = $this->get($u->json('url'))->assertStatus(200);
        $this->assertStringNotContainsString('secret-location', $raw->getContent(), 'đã xóa siêu dữ liệu ẩn');
        $this->api('GET', '/files/'.$ok->json('upload_id').'/url', ['token' => $b])->assertStatus(404);
        $tampered = preg_replace('/key=[^&]+/', 'key=avatar%2Fother.png', $u->json('url'));
        $this->get($tampered)->assertStatus(403);
    }

    public function test_listening_danh_sach_khong_lo_dap_an_tu_luu_client_seq_nop_va_cham(): void
    {
        $t = $this->user('lr@test.vn');
        $list = $this->api('GET', '/exams?q=kiểm thử', ['token' => $t])->assertJsonPath('data.0.status', 'NOT_STARTED');
        $this->assertSame([[2, 3], [1, 2], [2, 0], [3, 3]], array_map(fn ($s) => [count($s['parts']), $s['questions']], $list->json('data.0.skills')));
        $this->api('GET', '/exams')->assertStatus(401);

        $start = $this->api('POST', '/attempts', ['token' => $t, 'body' => ['exam_id' => self::EXAM, 'mode' => 'PRACTICE', 'skill' => 'LISTENING', 'time_limit_minutes' => null]])->assertStatus(201);
        $this->assertStringNotContainsString('library', $start->getContent(), 'không lộ đáp án');
        $id = $start->json('attempt_id');
        $dup = $this->api('POST', '/attempts', ['token' => $t, 'body' => ['exam_id' => self::EXAM, 'mode' => 'PRACTICE', 'skill' => 'LISTENING']]);
        $dup->assertJsonPath('error.code', 'ATTEMPT_IN_PROGRESS')->assertJsonPath('error.details.attempt_id', $id);
        $this->assertCount(1, $this->api('GET', '/exams?status=IN_PROGRESS', ['token' => $t])->json('data'));

        $this->api('PATCH', "/attempts/$id/answers", ['token' => $t, 'body' => ['client_seq' => 2, 'answers' => [['question_id' => 'G_L1_Q1', 'value' => ' LIBRARY '], ['question_id' => 'G_L1_Q2', 'value' => 'monday morning'], ['question_id' => 'G_L2_Q3', 'value' => 'B']]]])->assertJsonPath('saved', true);
        $this->api('PATCH', "/attempts/$id/answers", ['token' => $t, 'body' => ['client_seq' => 1, 'answers' => [['question_id' => 'G_L2_Q3', 'value' => 'A']]]])->assertJsonPath('saved', false);
        $got = $this->api('GET', "/attempts/$id", ['token' => $t]);
        $this->assertSame('B', collect($got->json('answers'))->firstWhere('question_id', 'G_L2_Q3')['value']);

        $this->api('POST', "/attempts/$id/submit", ['token' => $t])->assertStatus(400);
        $this->api('POST', "/attempts/$id/submit", ['token' => $t, 'headers' => ['Idempotency-Key' => 'k1']])->assertJsonPath('status', 'GRADED');
        $this->api('POST', "/attempts/$id/submit", ['token' => $t, 'headers' => ['Idempotency-Key' => 'k1']])->assertJsonPath('status', 'GRADED');
        $res = $this->api('GET', "/attempts/$id/result", ['token' => $t]);
        $this->assertSame(2, $res->json('skills.0.correct'), '" LIBRARY " đúng; "monday morning" vượt giới hạn 1 từ');
        $this->assertSame(3, $res->json('skills.0.total'));
        $this->assertEquals(6.5, $res->json('band_overall'), '2/3 → 27/40 → 6.5');
        $this->assertSame('library', $res->json('skills.0.parts.0.questions.0.correct_answer'));
        $this->api('PATCH', "/attempts/$id/answers", ['token' => $t, 'body' => ['client_seq' => 9, 'answers' => []]])->assertJsonPath('error.code', 'ATTEMPT_CLOSED');
        $this->assertGreaterThanOrEqual(1, $this->api('GET', '/exams/'.self::EXAM, ['token' => $t])->json('attempt_count'));
        // Lịch sử bài thi (SCR34 / SCR33).
        $h = $this->api('GET', '/attempts?limit=5', ['token' => $t])->assertStatus(200);
        $this->assertSame($id, $h->json('data.0.attempt_id'));
        $this->assertSame(1, $h->json('meta.total'));
    }

    public function test_simulation_ap_thoi_luong_chuan_het_gio_server_tu_nop(): void
    {
        $t = $this->user('sim@test.vn');
        $s = $this->api('POST', '/attempts', ['token' => $t, 'body' => ['exam_id' => self::EXAM, 'mode' => 'SIMULATION', 'skill' => 'READING', 'time_limit_minutes' => 5]]);
        $ms = strtotime($s->json('deadline_at')) - strtotime($s->json('started_at'));
        $this->assertEqualsWithDelta(3600, $ms, 5, 'Reading 60 phút');
        Attempt::query()->where('id', $s->json('attempt_id'))->update(['deadline_at' => Time::db(Time::now()->subSeconds(10))]);
        app(AttemptsService::class)->sweepExpired();
        $r = $this->api('GET', '/attempts/'.$s->json('attempt_id').'/result', ['token' => $t])->assertJsonPath('status', 'GRADED');
        $this->assertSame(0, $r->json('skills.0.correct'));
        $this->assertSame('TIMER', Attempt::find($s->json('attempt_id'))->submitted_by);
    }

    public function test_chong_idor_va_danh_gia_de_chi_sau_khi_nop(): void
    {
        $a = $this->user('own1@test.vn');
        $b = $this->user('own2@test.vn');
        $this->api('PUT', '/exams/'.self::EXAM.'/reviews/me', ['token' => $a, 'body' => ['stars' => 5]])->assertStatus(403);
        $s = $this->api('POST', '/attempts', ['token' => $a, 'body' => ['exam_id' => self::EXAM, 'mode' => 'PRACTICE', 'skill' => 'READING']]);
        $id = $s->json('attempt_id');
        $this->api('GET', "/attempts/$id", ['token' => $b])->assertStatus(404);
        $this->api('POST', "/attempts/$id/submit", ['token' => $b, 'headers' => ['Idempotency-Key' => 'x']])->assertStatus(404);
        $this->api('POST', "/attempts/$id/submit", ['token' => $a, 'headers' => ['Idempotency-Key' => 'y']]);
        $before = $this->api('GET', '/exams/'.self::EXAM, ['token' => $a])->json('rating_count');
        $this->api('PUT', '/exams/'.self::EXAM.'/reviews/me', ['token' => $a, 'body' => ['stars' => 4, 'comment' => 'Tốt']])->assertStatus(200);
        $this->api('PUT', '/exams/'.self::EXAM.'/reviews/me', ['token' => $a, 'body' => ['stars' => 2]]);
        $e = $this->api('GET', '/exams/'.self::EXAM, ['token' => $a]);
        $this->assertSame($before + 1, $e->json('rating_count'));
        $this->assertContains(['stars' => 2, 'comment' => null, 'author' => 'Học Viên'], array_map(fn ($r) => array_intersect_key($r, ['stars' => 1, 'comment' => 1, 'author' => 1]), $this->api('GET', '/exams/'.self::EXAM.'/reviews', ['token' => $a])->json('data')));
    }

    public function test_writing_ocr_anh_viet_tay_roi_cham_ai_2_task(): void
    {
        $t = $this->user('wr@test.vn');
        $id = $this->api('POST', '/attempts', ['token' => $t, 'body' => ['exam_id' => self::EXAM, 'mode' => 'PRACTICE', 'skill' => 'WRITING']])->json('attempt_id');
        $png = self::png(30, 30);
        $up = $this->upload($t, 'handwriting', $png, 'p1.png');
        $other = $this->user('wr2@test.vn');
        $up2 = $this->upload($other, 'handwriting', $png, 'p.png');
        $this->api('POST', "/attempts/$id/writing/P_W1/handwriting", ['token' => $t, 'body' => ['upload_ids' => [$up2->json('upload_id')]]])->assertStatus(400);
        $this->api('POST', "/attempts/$id/writing/P_W1/handwriting", ['token' => $t, 'body' => ['upload_ids' => [$up->json('upload_id')]]])->assertStatus(202);
        $ocr = $this->api('GET', "/attempts/$id/writing/P_W1/handwriting", ['token' => $t])->assertJsonPath('status', 'DONE');
        $this->api('PATCH', "/attempts/$id/answers", ['token' => $t, 'body' => ['client_seq' => 1, 'writing' => [['task_id' => 'P_W1', 'text' => $ocr->json('text')], ['task_id' => 'P_W2', 'text' => 'Some people think...']]]]);
        $this->api('POST', "/attempts/$id/submit", ['token' => $t, 'headers' => ['Idempotency-Key' => 'w']])->assertStatus(202);
        $r = $this->api('GET', "/attempts/$id/result", ['token' => $t])->assertJsonPath('status', 'GRADED');
        $this->assertTrue($r->json('skills.0.ai_generated'));
        $this->assertCount(2, $r->json('skills.0.tasks'));
        $this->assertEquals(6.5, $r->json('skills.0.tasks.0.band'), 'trung bình 6.625 làm tròn xuống 6.5');
        $this->assertEquals(6.5, $r->json('skills.0.band'));
        $this->assertSame(['Giả lập'], $r->json('skills.0.tasks.0.strengths'));
        $this->assertNotNull($r->json('skills.0.tasks.0.criteria.lexical'));
    }

    public function test_speaking_ghi_am_tung_cau_stt_cham_theo_part(): void
    {
        $t = $this->user('sp@test.vn');
        $id = $this->api('POST', '/attempts', ['token' => $t, 'body' => ['exam_id' => self::EXAM, 'mode' => 'PRACTICE', 'skill' => 'SPEAKING']])->json('attempt_id');
        $mp3 = "ID3\x03\x00\x00\x00\x00\x00\x00".str_repeat("\xFF\xFB\x90\x00".str_repeat("\x00", 413), 20);
        foreach ([1, 2, 3] as $n) {
            $up = $this->upload($t, 'speaking_answer', $mp3, "q$n.mp3")->assertStatus(201);
            $this->api('PUT', "/attempts/$id/speaking/G_S{$n}_Q1/recording", ['token' => $t, 'body' => ['upload_id' => $up->json('upload_id'), 'duration_ms' => 1000]])->assertStatus(200);
        }
        $this->api('POST', "/attempts/$id/submit", ['token' => $t, 'headers' => ['Idempotency-Key' => 's']]);
        $r = $this->api('GET', "/attempts/$id/result", ['token' => $t])->assertJsonPath('status', 'GRADED');
        $this->assertEquals(6, $r->json('skills.0.band'), '6, 6, 6, 6.5 → 6.125 → 6.0');
        $this->assertCount(3, $r->json('skills.0.parts'));
        $this->assertNotEmpty($r->json('skills.0.parts.0.questions.0.transcript'));
        $this->assertNotEmpty($r->json('skills.0.parts.0.questions.0.audio_url'));
    }

    public function test_full_test_lan_luot_4_ky_nang_roi_tinh_band_tong(): void
    {
        $t = $this->user('full@test.vn');
        $s = $this->api('POST', '/attempts', ['token' => $t, 'body' => ['exam_id' => self::EXAM, 'mode' => 'FULL_TEST']])->assertJsonPath('current_skill', 'LISTENING');
        $id = $s->json('attempt_id');
        $this->api('POST', "/attempts/$id/sections/LISTENING/finish", ['token' => $t])->assertJsonPath('current_skill', 'READING');
        $this->api('GET', '/exams/'.self::EXAM, ['token' => $t])->assertJsonPath('my_progress_percent', 25);
        $this->api('POST', "/attempts/$id/submit", ['token' => $t, 'headers' => ['Idempotency-Key' => 'f1']])->assertJsonPath('current_skill', 'WRITING');
        $this->api('POST', "/attempts/$id/sections/WRITING/finish", ['token' => $t]);
        $this->api('POST', "/attempts/$id/submit", ['token' => $t, 'headers' => ['Idempotency-Key' => 'f2']]);
        $r = $this->api('GET', "/attempts/$id/result", ['token' => $t]);
        $this->assertContains($r->json('status'), ['GRADED', 'AI_FAILED']);
        $this->assertCount(4, $r->json('skills'));
        $this->assertIsNumeric($r->json('band_overall'));
    }

    public function test_chatbot_sse_tep_dinh_kem_chong_idor(): void
    {
        $t = $this->user('chat@test.vn');
        $other = $this->user('chat2@test.vn');
        $s = $this->api('POST', '/ai/chat/sessions', ['token' => $t])->assertStatus(201);
        $png = self::png(10, 10);
        $up = $this->upload($t, 'chat_attachment', $png, 'essay.png')->assertStatus(201);
        $res = $this->api('POST', '/ai/chat/sessions/'.$s->json('id').'/messages', ['token' => $t, 'body' => ['content' => 'Chấm giúp mình bài này', 'attachments' => [$up->json('upload_id')]]]);
        $this->assertStringContainsString('text/event-stream', $res->headers->get('Content-Type'));
        $body = $res->streamedContent();
        $this->assertStringContainsString('event: delta', $body);
        $this->assertStringContainsString('event: done', $body);
        $msgs = $this->api('GET', '/ai/chat/sessions/'.$s->json('id').'/messages', ['token' => $t]);
        $this->assertCount(2, $msgs->json('data'));
        $this->assertSame('essay.png', $msgs->json('data.0.attachments.0.name'));
        $this->api('GET', '/ai/chat/sessions/'.$s->json('id').'/messages', ['token' => $other])->assertStatus(404);
        $this->upload($t, 'chat_attachment', $png.str_repeat("\0", 6 * 1024 * 1024), 'big.png')->assertStatus(413);
    }

    public function test_lich_su_scr33_loc_tom_tat_xoa_bai_va_don_sau_30_ngay(): void
    {
        $t = $this->user('hist@test.vn');
        $o = $this->user('hist2@test.vn');
        $ids = [];
        foreach (['LISTENING', 'READING'] as $skill) {
            $id = $this->api('POST', '/attempts', ['token' => $t, 'body' => ['exam_id' => self::EXAM, 'mode' => 'PRACTICE', 'skill' => $skill]])->json('attempt_id');
            if ($skill === 'LISTENING') {
                $this->api('PATCH', "/attempts/$id/answers", ['token' => $t, 'body' => ['client_seq' => 1, 'answers' => [['question_id' => 'G_L1_Q1', 'value' => 'library'], ['question_id' => 'G_L2_Q3', 'value' => 'B']]]]);
            }
            $this->api('POST', "/attempts/$id/submit", ['token' => $t, 'headers' => ['Idempotency-Key' => $skill]]);
            $ids[$skill] = $id;
        }
        // Bài đang làm dở không nằm trong lịch sử.
        $this->api('POST', '/attempts', ['token' => $t, 'body' => ['exam_id' => self::EXAM, 'mode' => 'PRACTICE', 'skill' => 'WRITING']]);

        $h = $this->api('GET', '/me/attempts', ['token' => $t])->assertStatus(200);
        $this->assertSame(2, $h->json('meta.total'));
        $this->assertSame(2, $h->json('meta.summary.total'));
        $this->assertEquals(6.5, $h->json('meta.summary.best_band'), 'Listening 2/3 → 27/40 → 6.5');
        $this->assertEquals(3.3, $h->json('meta.summary.avg_band'), '(6.5 + 0) / 2');
        $this->assertSame(['READING'], $h->json('data.0.skills'));
        $this->assertSame(1, $this->api('GET', '/me/attempts?skill=LISTENING', ['token' => $t])->json('meta.total'));
        $this->assertSame(2, $this->api('GET', '/me/attempts?q=kiểm thử', ['token' => $t])->json('meta.total'));
        $this->assertSame(0, $this->api('GET', '/me/attempts?q=không có', ['token' => $t])->json('meta.total'));
        $this->assertSame(0, $this->api('GET', '/me/attempts?from=2000-01-01&to=2000-01-02', ['token' => $t])->json('meta.total'));
        $this->api('GET', '/me/attempts?from=2026-02-02&to=2026-01-01', ['token' => $t])->assertStatus(400);

        $this->api('DELETE', '/me/attempts/'.$ids['LISTENING'], ['token' => $o])->assertStatus(404);
        $this->api('DELETE', '/me/attempts/'.$ids['LISTENING'], ['token' => $t])->assertStatus(204);
        $this->assertSame(1, $this->api('GET', '/me/attempts', ['token' => $t])->json('meta.total'));
        $this->api('GET', '/attempts/'.$ids['LISTENING'].'/result', ['token' => $t])->assertStatus(404);

        Attempt::withTrashedAttempts()->where('id', $ids['LISTENING'])->update(['deleted_at' => Time::db(Time::now()->subDays(31))]);
        $this->assertSame(1, app(AttemptsService::class)->purgeDeleted());
        $this->assertSame(0, AttemptAnswer::query()->where('attempt_id', $ids['LISTENING'])->count());
        $this->assertSame(0, app(AttemptsService::class)->purgeDeleted(), 'không xử lý lại');
    }
}
