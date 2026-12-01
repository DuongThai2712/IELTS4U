<?php

namespace Tests\Feature;

use App\Http\Controllers\Api\AdminReportsController;
use App\Models\Attempt;
use App\Models\AuditLog;
use App\Models\Exam;
use App\Models\ExamPart;
use App\Models\ExamSection;
use App\Models\Question;
use App\Models\QuestionGroup;
use App\Models\User;
use App\Support\Time;
use Tests\TestCase;

/** Kiểm thử Module 5: dashboard tiến độ, bài thi đã nộp (quản trị), báo cáo, nhật ký, tìm kiếm, lượt truy cập. */
class Module5Test extends TestCase
{
    private static bool $seeded = false;

    private static int $seq = 0;

    protected function setUp(): void
    {
        parent::setUp();
        if (! self::$seeded) {
            $this->seed5();
            self::$seeded = true;
        }
    }

    /** Hai đề kỹ thuật: M5A (Nghe + Viết), M5B (Đọc) — M5B dùng để kiểm tra "Gợi ý luyện tập". */
    private function seed5(): void
    {
        Exam::query()->whereIn('id', ['M5A', 'M5B'])->delete();
        foreach (['M5A' => 'Đề M5 A', 'M5B' => 'Đề M5 B'] as $id => $title) {
            Exam::create(['id' => $id, 'title' => $title, 'source' => 'ACTUAL_TEST', 'status' => 'PUBLISHED', 'published_at' => Time::now()->subMinute(), 'created_at' => Time::now(), 'updated_at' => Time::now()]);
        }
        ExamSection::create(['id' => 'M5A_L', 'exam_id' => 'M5A', 'skill' => 'LISTENING', 'duration_minutes' => 32]);
        ExamSection::create(['id' => 'M5A_W', 'exam_id' => 'M5A', 'skill' => 'WRITING', 'duration_minutes' => 60]);
        ExamSection::create(['id' => 'M5B_R', 'exam_id' => 'M5B', 'skill' => 'READING', 'duration_minutes' => 60]);
        ExamPart::create(['id' => 'M5A_PL', 'section_id' => 'M5A_L', 'order' => 1, 'title' => 'Part 1', 'stimulus' => (object) []]);
        QuestionGroup::create(['id' => 'M5A_GL', 'part_id' => 'M5A_PL', 'order' => 1, 'instructions' => 'Choose', 'type' => 'MCQ_SINGLE']);
        Question::create(['id' => 'M5A_Q1', 'group_id' => 'M5A_GL', 'number' => 1, 'prompt' => 'Q1', 'answer_key' => ['choice' => 'B'], 'options' => ['A', 'B', 'C']]);
        Question::create(['id' => 'M5A_Q2', 'group_id' => 'M5A_GL', 'number' => 2, 'prompt' => 'Q2', 'answer_key' => ['choice' => 'A'], 'options' => ['A', 'B', 'C']]);
        foreach ([1, 2] as $n) {
            ExamPart::create(['id' => "M5A_PW$n", 'section_id' => 'M5A_W', 'order' => $n, 'title' => "Task $n", 'stimulus' => (object) ['prompt' => "Topic $n"]]);
            QuestionGroup::create(['id' => "M5A_GW$n", 'part_id' => "M5A_PW$n", 'order' => 1, 'instructions' => 'Write', 'type' => 'WRITING_TASK']);
        }
        ExamPart::create(['id' => 'M5B_PR', 'section_id' => 'M5B_R', 'order' => 1, 'title' => 'Passage 1', 'stimulus' => (object) ['passage' => 'Text']]);
        QuestionGroup::create(['id' => 'M5B_GR', 'part_id' => 'M5B_PR', 'order' => 1, 'instructions' => 'TFNG', 'type' => 'TFNG']);
        Question::create(['id' => 'M5B_Q1', 'group_id' => 'M5B_GR', 'number' => 1, 'prompt' => 'Q1', 'answer_key' => ['choice' => 'TRUE']]);
    }

    private function as(string $role, string $name = 'Người M5'): array
    {
        $email = strtolower($role).'.m5.'.(++self::$seq).'@test.vn';
        $this->registerVerified($email, $name.' '.self::$seq);
        User::query()->where('email', $email)->update(['role' => $role]);

        return ['token' => $this->token($email), 'id' => User::query()->where('email', $email)->value('id'), 'email' => $email];
    }

    private function listening(string $t, array $answers): string
    {
        $id = $this->api('POST', '/attempts', ['token' => $t, 'body' => ['exam_id' => 'M5A', 'mode' => 'PRACTICE', 'skill' => 'LISTENING']])->json('attempt_id');
        $this->api('PATCH', "/attempts/$id/answers", ['token' => $t, 'body' => ['client_seq' => 1, 'answers' => $answers]]);
        $this->api('POST', "/attempts/$id/submit", ['token' => $t, 'headers' => ['Idempotency-Key' => "l$id"]])->assertSuccessful();

        return $id;
    }

    private function writing(string $t): string
    {
        $id = $this->api('POST', '/attempts', ['token' => $t, 'body' => ['exam_id' => 'M5A', 'mode' => 'PRACTICE', 'skill' => 'WRITING']])->json('attempt_id');
        $this->api('PATCH', "/attempts/$id/answers", ['token' => $t, 'body' => ['client_seq' => 1, 'writing' => [['task_id' => 'M5A_PW1', 'text' => 'Chart text.'], ['task_id' => 'M5A_PW2', 'text' => 'Essay text.']]]]);
        $this->api('POST', "/attempts/$id/submit", ['token' => $t, 'headers' => ['Idempotency-Key' => "w$id"]])->assertSuccessful();

        return $id;
    }

    public function test_scr24_dashboard_trong_roi_co_du_lieu_loc_ky_nang_bieu_do_muc_tieu_goi_y(): void
    {
        $u = $this->as('USER');
        $empty = $this->api('GET', '/me/dashboard', ['token' => $u['token']])->assertOk();
        $this->assertFalse($empty->json('has_data'));
        $this->assertSame(0, $empty->json('summary.total_attempts'));
        $this->assertNull($empty->json('summary.avg_band'));
        $this->assertNull($empty->json('recommendation'));

        $this->api('PUT', '/me/goals', ['token' => $u['token'], 'body' => ['target_band' => '7.0', 'priority_skills' => ['READING']]])->assertOk();
        $this->listening($u['token'], [['question_id' => 'M5A_Q1', 'value' => 'B'], ['question_id' => 'M5A_Q2', 'value' => 'C']]);
        $this->writing($u['token']);

        $d = $this->api('GET', '/me/dashboard?range=30d&chart_range=7d', ['token' => $u['token']])->assertOk();
        $this->assertTrue($d->json('has_data'));
        $this->assertSame(2, $d->json('summary.total_attempts'));
        $this->assertSame(2, $d->json('summary.total_delta'), 'kỳ trước 0 bài');
        $this->assertEquals(6.5, $d->json('by_skill.WRITING'));
        $this->assertNotNull($d->json('by_skill.LISTENING'));
        $this->assertNull($d->json('by_skill.READING'));
        $this->assertCount(7, $d->json('progress.points'));
        $this->assertContains($d->json('progress.points.6.label'), ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']);
        $this->assertNotNull($d->json('progress.points.6.band'), 'hôm nay có bài');
        // Listening sai 1/2 câu (band thấp hơn Writing) → cần cải thiện, gợi ý dạng câu sai nhiều nhất.
        $this->assertSame(['WRITING'], $d->json('analysis.strengths'));
        $this->assertSame('LISTENING', $d->json('analysis.improvements.0.skill'));
        $this->assertSame(['Luyện dạng Multiple Choice'], $d->json('analysis.improvements.0.tips'));
        $this->assertSame('7.0', $d->json('goal.target_band'));
        $this->assertNotNull($d->json('goal.progress_percent'));
        // Gợi ý: đề chưa làm của kỹ năng yếu nhất (Nghe); nếu không còn đề Nghe thì theo kỹ năng ưu tiên (Đọc → M5B).
        $rec = $d->json('recommendation');
        $this->assertNotSame('M5A', $rec['exam_id'], 'không gợi ý đề đã làm');
        $rec['skill'] === 'READING'
            ? $this->assertSame(['M5B', 'Luyện tập Reading - Passage 1'], [$rec['exam_id'], $rec['title']])
            : $this->assertSame('LISTENING', $rec['skill']);

        $l = $this->api('GET', '/me/dashboard?skill=WRITING&chart_range=30d', ['token' => $u['token']])->assertOk();
        $this->assertSame(1, $l->json('summary.total_attempts'));
        $this->assertEquals(6.5, $l->json('summary.best_band'));
        $this->assertCount(30, $l->json('progress.points'));
        $this->assertCount(13, $this->api('GET', '/me/dashboard?chart_range=90d', ['token' => $u['token']])->json('progress.points'));
        $this->assertSame(400, $this->api('GET', '/me/dashboard?range=1y', ['token' => $u['token']])->status());
    }

    public function test_scr27_danh_sach_loc_cham_lai_sua_diem_xoa_xuat_excel_va_phan_quyen(): void
    {
        $u = $this->as('USER', 'Học Viên Bảy');
        $mod = $this->as('MODERATOR');
        $admin = $this->as('ADMIN');
        $lid = $this->listening($u['token'], [['question_id' => 'M5A_Q1', 'value' => 'B']]);
        $wid = $this->writing($u['token']);
        $seq = Attempt::find($wid)->seq;

        $this->assertSame(403, $this->api('GET', '/admin/attempts', ['token' => $u['token']])->status());
        $list = $this->api('GET', '/admin/attempts?range=all&q=Học Viên Bảy', ['token' => $mod['token']])->assertOk();
        $this->assertSame(2, $list->json('meta.total'));
        $this->assertSame(2, $list->json('meta.counts.GRADED'));
        $this->assertSame("B-$seq", $list->json('data.0.code'));
        $this->assertSame('WEB', $list->json('data.0.form'));
        $this->assertSame(1, $this->api('GET', "/admin/attempts?range=all&q=B-$seq", ['token' => $mod['token']])->json('meta.total'));
        $this->assertSame(1, $this->api('GET', '/admin/attempts?range=all&skill=LISTENING&q=Học Viên Bảy', ['token' => $mod['token']])->json('meta.total'));

        // Chấm lại AI: chỉ bài có Viết/Nói.
        $this->assertSame(409, $this->api('POST', "/admin/attempts/$lid/regrade", ['token' => $mod['token']])->status());
        $this->api('POST', "/admin/attempts/$wid/regrade", ['token' => $mod['token']])->assertOk();
        $this->assertSame('GRADED', Attempt::find($wid)->status, 'hàng đợi đồng bộ trong kiểm thử → chấm xong ngay');
        $this->assertEquals(6.5, Attempt::find($wid)->band_overall);

        // Sửa điểm thủ công: bắt buộc lý do, band bước 0.5; bài lỗi chấm AI chuyển sang Đã chấm.
        Attempt::query()->where('id', $wid)->update(['status' => 'AI_FAILED', 'band_overall' => null]);
        $this->assertSame(400, $this->api('PATCH', "/admin/attempts/$wid/scores", ['token' => $mod['token'], 'body' => ['skill' => 'WRITING', 'band' => 7.0]])->status());
        $this->assertSame(400, $this->api('PATCH', "/admin/attempts/$wid/scores", ['token' => $mod['token'], 'body' => ['skill' => 'WRITING', 'band' => 7.3, 'reason' => 'Giám khảo chấm lại']])->status());
        $this->assertSame(400, $this->api('PATCH', "/admin/attempts/$lid/scores", ['token' => $mod['token'], 'body' => ['skill' => 'WRITING', 'band' => 7.0, 'reason' => 'Không có phần Viết']])->status());
        $this->api('PATCH', "/admin/attempts/$wid/scores", ['token' => $mod['token'], 'body' => ['skill' => 'WRITING', 'band' => 7.0, 'criteria' => ['task' => 7, 'coherence' => 7, 'lexical' => 7.5, 'grammar' => 6.5], 'reason' => 'Giám khảo chấm lại']])
            ->assertOk()->assertJsonPath('status', 'GRADED');
        $this->assertEquals(7.0, $this->api('GET', "/attempts/$wid/result", ['token' => $u['token']])->json('band_overall'), 'người học thấy điểm mới');
        $log = AuditLog::query()->where('action', 'SCORE_OVERRIDE')->where('target_id', $wid)->first();
        $this->assertSame('MODERATOR', $log->actor_role);
        $this->assertEquals(6.5, $log->details['before']['band']);

        // Nút "Xem": Moderator mở trang kết quả của người học; người học khác vẫn không xem được.
        $this->api('GET', "/attempts/$wid/result", ['token' => $mod['token']])->assertOk()->assertJsonPath('attempt_id', $wid);
        $this->assertSame(404, $this->api('GET', "/attempts/$wid/result", ['token' => $this->as('USER')['token']])->status());
        $show = $this->api('GET', "/admin/attempts/$wid", ['token' => $mod['token']])->assertOk();
        $this->assertSame("B-$seq", $show->json('code'));
        $this->assertNotEmpty($show->json('ai_jobs'));

        // Xuất Excel và xóa: chỉ Admin.
        $this->assertSame(403, $this->api('GET', '/admin/attempts/export?range=all', ['token' => $mod['token']])->status());
        $x = $this->api('GET', '/admin/attempts/export?range=all', ['token' => $admin['token']]);
        $x->assertOk();
        $this->assertStringContainsString('spreadsheetml', $x->headers->get('Content-Type'));
        $this->assertSame(403, $this->api('DELETE', "/admin/attempts/$lid", ['token' => $mod['token']])->status());
        $this->api('DELETE', "/admin/attempts/$lid", ['token' => $admin['token']])->assertNoContent();
        $this->assertSame(1, $this->api('GET', '/admin/attempts?range=all&q=Học Viên Bảy', ['token' => $mod['token']])->json('meta.total'));
        $this->assertTrue(AuditLog::query()->where(['action' => 'ATTEMPT_DELETE', 'target_id' => $lid])->exists());
    }

    public function test_bao_cao_tong_quan_he_thong_dong_gop_luot_truy_cap_va_chia_cot(): void
    {
        $mod = $this->as('MODERATOR');
        $admin = $this->as('ADMIN');
        $u = $this->as('USER');
        $this->writing($u['token']);

        // Beacon lượt truy cập: cùng trình duyệt trong 30 phút = 1 lượt; trình duyệt khác = lượt mới.
        $before = $this->api('GET', '/admin/overview', ['token' => $mod['token']])->json('kpis.visits.value');
        $cid = str_repeat('ab', 16);
        $ev = ['events' => [['type' => 'PAGE_VIEW', 'path' => '/'], ['type' => 'PAGE_VIEW', 'path' => '/khoa-hoc/']]];
        $this->api('POST', '/analytics/events', ['body' => ['client_id' => $cid] + $ev])->assertNoContent();
        $this->api('POST', '/analytics/events', ['body' => ['client_id' => $cid] + $ev])->assertNoContent();
        $this->api('POST', '/analytics/events', ['body' => ['client_id' => str_repeat('cd', 16)] + $ev])->assertNoContent();
        $this->assertSame(400, $this->api('POST', '/analytics/events', ['body' => ['client_id' => 'x', 'events' => []]])->status());

        $o = $this->api('GET', '/admin/overview', ['token' => $mod['token']])->assertOk();
        $this->assertSame($before + 2, $o->json('kpis.visits.value'));
        $this->assertGreaterThanOrEqual(1, $o->json('kpis.attempts.value'));
        $this->assertGreaterThanOrEqual(1, $o->json('kpis.ai_graded.value'));
        $this->assertGreaterThanOrEqual(1, $o->json('kpis.active_users.value'));
        $this->assertCount(8, $o->json('series.points'));
        $this->assertSame('Tuần 8', $o->json('series.points.7.label'));
        $this->assertGreaterThanOrEqual(1, $o->json('series.points.7.WRITING'));
        $this->assertArrayHasKey('ai_failed', $o->json('todo'));

        $this->assertCount(7, $this->api('GET', '/admin/reports/system?range=7d', ['token' => $mod['token']])->json('series.points'));
        $s30 = $this->api('GET', '/admin/reports/system?range=30d', ['token' => $mod['token']])->assertOk();
        $this->assertSame('week', $s30->json('series.unit'));
        $this->assertCount(5, $s30->json('series.points'));
        $this->assertCount(13, $this->api('GET', '/admin/reports/system?range=90d', ['token' => $mod['token']])->json('series.points'));
        $today = now('Asia/Ho_Chi_Minh');
        $c = $this->api('GET', '/admin/reports/system?range=custom&from='.$today->copy()->subDays(9)->format('Y-m-d').'&to='.$today->format('Y-m-d'), ['token' => $mod['token']])->assertOk();
        $this->assertSame('day', $c->json('series.unit'));
        $this->assertCount(10, $c->json('series.points'));
        $this->assertSame(400, $this->api('GET', '/admin/reports/system?range=custom&from=2026-01-10&to=2026-01-01', ['token' => $mod['token']])->status());
        $this->assertArrayHasKey('done', $s30->json('ai'));

        $con = $this->api('GET', '/admin/reports/contributions?range=30d', ['token' => $mod['token']])->assertOk();
        $this->assertArrayHasKey('approval_rate', $con->json('kpis'));
        $this->assertCount(5, $con->json('series.points'));
        $this->assertIsArray($con->json('contributors'));

        // Xuất báo cáo: chỉ Admin.
        $this->assertSame(403, $this->api('GET', '/admin/reports/system/export?range=30d', ['token' => $mod['token']])->status());
        foreach (['overview', 'system', 'contributions', 'audit-logs'] as $rep) {
            $this->api('GET', "/admin/reports/$rep/export?range=30d", ['token' => $admin['token']])->assertOk();
        }
        $this->assertSame(403, $this->api('GET', '/admin/overview', ['token' => $u['token']])->status());
    }

    public function test_nhat_ky_hoat_dong_chi_admin_chi_tiet_va_dang_nhap_quan_tri(): void
    {
        $mod = $this->as('MODERATOR', 'Kiểm Duyệt');
        $admin = $this->as('ADMIN');
        // Đăng nhập quản trị sai mật khẩu → "Thất bại".
        $this->login($mod['email'], null, null, 'SaiMatKhau123')->assertStatus(401);
        $this->assertSame(403, $this->api('GET', '/admin/audit-logs', ['token' => $mod['token']])->status());
        $l = $this->api('GET', '/admin/audit-logs?action=ADMIN_LOGIN&result=FAILURE&q=Kiểm Duyệt', ['token' => $admin['token']])->assertOk();
        $this->assertSame(1, $l->json('meta.total'));
        $this->assertSame('Đăng nhập quản trị', $l->json('data.0.action_label'));
        $this->assertSame('Moderator', AdminReportsController::ROLE_LABEL[$l->json('data.0.role')]);
        $this->assertMatchesRegularExpression('/^\d+\.\d+\.\*\.\*$/', $l->json('data.0.ip'), 'IP đã che');
        $this->assertNotEmpty($l->json('filters.actions'));

        // Đổi vai trò → chi tiết có giá trị trước/sau.
        $u = $this->as('USER', 'Lên Vai Trò');
        $this->api('PATCH', "/admin/users/{$u['id']}/role", ['token' => $admin['token'], 'body' => ['role' => 'CONTRIBUTOR', 'reason' => 'Đóng góp tốt']])->assertOk();
        $row = $this->api('GET', '/admin/audit-logs?action=ROLE_CHANGED', ['token' => $admin['token']])->json('data.0');
        $this->assertStringContainsString('User → Contributor', $row['target']);
        $detail = $this->api('GET', "/admin/audit-logs/{$row['id']}", ['token' => $admin['token']])->assertOk();
        $this->assertSame(['role' => 'USER'], $detail->json('before'));
        $this->assertSame(['role' => 'CONTRIBUTOR'], $detail->json('after'));
    }

    public function test_dd13_tim_kiem_quan_tri(): void
    {
        $mod = $this->as('MODERATOR');
        $this->as('USER', 'Tìm Thấy Tôi');
        $this->assertSame(400, $this->api('GET', '/admin/search?q=a', ['token' => $mod['token']])->status());
        $r = $this->api('GET', '/admin/search?q=Tìm Thấy', ['token' => $mod['token']])->assertOk();
        $this->assertSame('USER', $r->json('USER.0.role'));
        $this->assertStringStartsWith('Tìm Thấy Tôi', $r->json('USER.0.name'));
        $this->assertIsArray($r->json('CONTENT'));
        $this->assertIsArray($r->json('REPORT'));
    }
}
