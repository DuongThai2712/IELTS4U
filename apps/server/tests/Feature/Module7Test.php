<?php

namespace Tests\Feature;

use App\Models\SecurityEvent;
use App\Models\User;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** Kiểm thử đầu-cuối Module 7 (docs/02 mục 2, 3, 11). */
class Module7Test extends TestCase
{
    // ───────── Đăng ký & xác thực email ─────────

    public function test_loi_tung_o_theo_scr03(): void
    {
        $r = $this->api('POST', '/auth/register', ['ip' => self::newIp(), 'body' => ['full_name' => '', 'email' => 'sai', 'password' => 'abc', 'confirm_password' => 'x', 'accept_terms' => false]]);
        $r->assertStatus(400)->assertJsonPath('error.code', 'VALIDATION_FAILED');
        foreach (['full_name', 'email', 'password', 'accept_terms'] as $f) {
            $this->assertNotEmpty($r->json("error.details.fields.$f"), $f);
        }
    }

    public function test_email_da_ton_tai_van_tra_cung_response(): void
    {
        $this->registerVerified('dup@test.vn');
        $r = $this->api('POST', '/auth/register', ['ip' => self::newIp(), 'body' => ['full_name' => 'X', 'email' => 'dup@test.vn', 'password' => self::PASS, 'confirm_password' => self::PASS, 'accept_terms' => true]]);
        $r->assertStatus(202)->assertJsonPath('masked_email', '**@test.vn');
        $this->assertNotEmpty($r->json('registration_ticket'));
    }

    public function test_chua_xac_thuc_sai_mat_khau_401_dung_mat_khau_403(): void
    {
        $this->api('POST', '/auth/register', ['ip' => self::newIp(), 'body' => ['full_name' => 'N', 'email' => 'nv@test.vn', 'password' => self::PASS, 'confirm_password' => self::PASS, 'accept_terms' => true]]);
        $this->assertSame('INVALID_CREDENTIALS', $this->login('nv@test.vn', null, null, 'WrongPass1')->json('error.code'));
        $this->assertSame('EMAIL_NOT_VERIFIED', $this->login('nv@test.vn')->json('error.code'));
    }

    public function test_link_xac_thuc_chi_dung_1_lan(): void
    {
        $this->api('POST', '/auth/register', ['ip' => self::newIp(), 'body' => ['full_name' => 'O', 'email' => 'once@test.vn', 'password' => self::PASS, 'confirm_password' => self::PASS, 'accept_terms' => true]]);
        $token = self::lastTokenFor('once@test.vn', 'xac-thuc-email');
        $this->api('POST', '/auth/verify-email', ['body' => ['token' => $token]])->assertStatus(200);
        $this->api('POST', '/auth/verify-email', ['body' => ['token' => $token]])->assertStatus(410);
    }

    public function test_doi_email_bang_registration_ticket(): void
    {
        $r = $this->api('POST', '/auth/register', ['ip' => self::newIp(), 'body' => ['full_name' => 'C', 'email' => 'old@test.vn', 'password' => self::PASS, 'confirm_password' => self::PASS, 'accept_terms' => true]]);
        $this->api('POST', '/auth/register/change-email', ['ip' => self::newIp(), 'body' => ['registration_ticket' => $r->json('registration_ticket'), 'new_email' => 'new@test.vn']])->assertStatus(202);
        $this->assertNotNull(self::lastTokenFor('new@test.vn', 'xac-thuc-email'));
    }

    // ───────── Đăng nhập, phiên, tối đa 3 thiết bị ─────────

    public function test_thiet_bi_thu_4_da_phien_cu_nhat(): void
    {
        $this->registerVerified('dev@test.vn');
        $a = $this->login('dev@test.vn', self::dev('A'));
        usleep(20000);
        $b = $this->login('dev@test.vn', self::dev('B'));
        $b2 = $this->login('dev@test.vn', self::dev('B'));
        $this->assertNull($b2->json('replaced_session'));
        $this->login('dev@test.vn', self::dev('C'));
        $d = $this->login('dev@test.vn', self::dev('D'));
        $d->assertStatus(200)->assertJsonPath('replaced_session.device', 'Device A');
        $this->api('GET', '/me', ['token' => $a->json('access_token')])->assertStatus(401)->assertJsonPath('error.code', 'SESSION_REVOKED');
        $this->api('GET', '/me', ['token' => $b->json('access_token')])->assertStatus(401);
        $list = $this->api('GET', '/me/sessions', ['token' => $d->json('access_token')]);
        $this->assertCount(3, $list->json('data'));
        foreach ($list->json('data') as $s) {
            $this->assertMatchesRegularExpression('/^\d+\.xx\.xx\.xx$/', $s['ip'], 'IP bị che');
        }
    }

    public function test_khoa_15_phut_sau_5_lan_sai_theo_cap_tai_khoan_ip(): void
    {
        $this->registerVerified('lock@test.vn');
        $ip = self::newIp();
        for ($i = 0; $i < 4; $i++) {
            $this->login('lock@test.vn', null, $ip, 'WrongPass1')->assertStatus(401);
        }
        $this->login('lock@test.vn', null, $ip, 'WrongPass1')->assertStatus(423)->assertJsonPath('error.details.retry_after_seconds', 900);
        $this->login('lock@test.vn', null, $ip)->assertStatus(423);
        $this->login('lock@test.vn', null, self::newIp())->assertStatus(200);
    }

    public function test_refresh_can_csrf_xoay_vong_dung_lai_thu_hoi(): void
    {
        $this->registerVerified('rt@test.vn');
        $l = $this->login('rt@test.vn');
        $jar = self::jar($l);
        $this->assertArrayHasKey('rt', $jar);
        $this->assertArrayHasKey('csrf', $jar);
        $rt = collect($l->headers->getCookies())->first(fn ($c) => $c->getName() === 'rt');
        $this->assertTrue($rt->isHttpOnly());
        $this->assertSame('/api/v1/auth', $rt->getPath());
        $this->api('POST', '/auth/refresh', ['cookies' => $jar])->assertStatus(403);
        $r1 = $this->api('POST', '/auth/refresh', ['cookies' => $jar, 'csrf' => $jar['csrf']])->assertStatus(200);
        $jar2 = self::jar($r1) + $jar;
        $this->assertNotSame($jar['rt'], $jar2['rt']);
        $this->api('POST', '/auth/refresh', ['cookies' => $jar, 'csrf' => $jar['csrf']])->assertJsonPath('error.code', 'SESSION_REVOKED');
        $this->api('POST', '/auth/refresh', ['cookies' => $jar2, 'csrf' => $jar2['csrf']])->assertStatus(401);
        $this->assertGreaterThanOrEqual(1, SecurityEvent::query()->where('type', 'REFRESH_REUSE')->count());
    }

    public function test_dung_lai_refresh_token_thu_hoi_toan_bo_phien(): void
    {
        $this->registerVerified('rt2@test.vn');
        $a = $this->login('rt2@test.vn', self::dev(1));
        $b = $this->login('rt2@test.vn', self::dev(2));
        $jar = self::jar($a);
        $this->api('POST', '/auth/refresh', ['cookies' => $jar, 'csrf' => $jar['csrf']]);
        $this->api('POST', '/auth/refresh', ['cookies' => $jar, 'csrf' => $jar['csrf']]);
        $this->api('GET', '/me', ['token' => $b->json('access_token')])->assertStatus(401);
    }

    public function test_dang_xuat_thu_hoi_phien_hien_tai(): void
    {
        $this->registerVerified('out@test.vn');
        $l = $this->login('out@test.vn');
        $jar = self::jar($l);
        $this->api('POST', '/auth/logout', ['token' => $l->json('access_token'), 'cookies' => $jar, 'csrf' => $jar['csrf']])->assertStatus(204);
        $this->api('GET', '/me', ['token' => $l->json('access_token')])->assertStatus(401);
    }

    public function test_dang_xuat_thiet_bi_khac_va_chong_idor(): void
    {
        $this->registerVerified('md@test.vn');
        $this->registerVerified('other@test.vn');
        $a = $this->token('md@test.vn', self::dev('A'));
        $b = $this->token('md@test.vn', self::dev('B'));
        $o = $this->token('other@test.vn', self::dev('O'));
        $otherSid = $this->api('GET', '/me/sessions', ['token' => $o])->json('data.0.id');
        $this->api('DELETE', "/me/sessions/$otherSid", ['token' => $a])->assertStatus(404);
        $this->api('DELETE', '/me/sessions?scope=others', ['token' => $a])->assertJsonPath('revoked', 1);
        $this->api('GET', '/me', ['token' => $b])->assertStatus(401);
        $this->api('GET', '/me', ['token' => $a])->assertStatus(200);
    }

    // ───────── Quên & đặt lại mật khẩu ─────────

    public function test_quen_mat_khau_luon_202_dat_lai_thu_hoi_phien_link_1_lan(): void
    {
        $this->api('POST', '/auth/password/forgot', ['ip' => self::newIp(), 'body' => ['email' => 'khongco@test.vn']])->assertStatus(202);
        $this->registerVerified('fp@test.vn');
        $l = $this->token('fp@test.vn');
        $this->api('POST', '/auth/password/forgot', ['ip' => self::newIp(), 'body' => ['email' => 'fp@test.vn']])->assertStatus(202);
        $token = self::lastTokenFor('fp@test.vn', 'dat-lai-mat-khau');
        $this->api('GET', "/auth/password/reset/validate?token=$token")->assertStatus(200);
        $this->api('POST', '/auth/password/reset', ['body' => ['token' => $token, 'new_password' => 'NewPass456', 'confirm_password' => 'NewPass456']])->assertStatus(200);
        $this->api('GET', '/me', ['token' => $l])->assertStatus(401);
        $this->api('GET', "/auth/password/reset/validate?token=$token")->assertStatus(410);
        $this->login('fp@test.vn', null, null, 'NewPass456')->assertStatus(200);
    }

    public function test_quen_mat_khau_gioi_han_3_lan_email_gio(): void
    {
        $last = null;
        for ($i = 0; $i < 4; $i++) {
            $last = $this->api('POST', '/auth/password/forgot', ['ip' => self::newIp(), 'body' => ['email' => 'spam@test.vn']]);
        }
        $last->assertStatus(429)->assertJsonPath('error.message', 'Bạn đã yêu cầu quá nhiều lần. Vui lòng thử lại sau!');
    }

    // ───────── Hồ sơ & mục tiêu ─────────

    public function test_cap_nhat_ho_so_va_muc_tieu(): void
    {
        $this->registerVerified('pf@test.vn', 'Nguyễn Văn An');
        $l = $this->login('pf@test.vn');
        $t = $l->json('access_token');
        $this->assertFalse($l->json('user.onboarding_goal_set'));
        $this->api('PATCH', '/me', ['token' => $t, 'body' => ['display_name' => 'An', 'bio' => str_repeat('x', 161)]])->assertStatus(400);
        $this->api('PATCH', '/me', ['token' => $t, 'body' => ['display_name' => 'An', 'bio' => 'Xin chào']])->assertJsonPath('display_name', 'An');
        $this->api('PUT', '/me/goals', ['token' => $t, 'body' => ['target_band' => '8.5', 'current_level' => 'B1', 'priority_skills' => [], 'daily_study_minutes' => 30, 'reminder' => ['enabled' => false]]])->assertStatus(400);
        $g = $this->api('PUT', '/me/goals', ['token' => $t, 'body' => ['target_band' => '7.0', 'exam_date' => '2099-03-15', 'current_level' => 'B1', 'priority_skills' => ['WRITING', 'SPEAKING'], 'daily_study_minutes' => 30, 'reminder' => ['enabled' => true, 'time' => '20:00']]]);
        $g->assertStatus(200)->assertJsonPath('reminder.time', '20:00')->assertJsonPath('priority_skills', ['WRITING', 'SPEAKING']);
        $this->assertTrue($this->login('pf@test.vn', self::dev(2))->json('user.onboarding_goal_set'));
    }

    // ───────── Quản trị người dùng & phân quyền ─────────

    /** @return array{0:string,1:string,2:TestResponse,3:string} [admin, mod, userLogin, suffix] */
    private function adminSetup(): array
    {
        $s = substr(md5((string) microtime(true)), 0, 6);
        foreach (["adm$s@test.vn", "mod$s@test.vn", "usr$s@test.vn"] as $e) {
            $this->registerVerified($e);
        }
        User::query()->where('email', "adm$s@test.vn")->update(['role' => 'ADMIN']);
        User::query()->where('email', "mod$s@test.vn")->update(['role' => 'MODERATOR']);

        return [$this->token("adm$s@test.vn"), $this->token("mod$s@test.vn"), $this->login("usr$s@test.vn"), $s];
    }

    public function test_user_khong_vao_duoc_khu_quan_tri(): void
    {
        [, , $user] = $this->adminSetup();
        $this->api('GET', '/admin/users', ['token' => $user->json('access_token')])->assertStatus(403);
    }

    public function test_moderator_chi_doi_user_contributor_token_cu_stale(): void
    {
        [, $mod, $user, $s] = $this->adminSetup();
        $list = $this->api('GET', "/admin/users?q=usr$s@test.vn", ['token' => $mod])->assertStatus(200);
        $this->assertGreaterThanOrEqual(3, $list->json('meta.counts_by_role.total'));
        $id = $list->json('data.0.id');
        $this->api('PATCH', "/admin/users/$id/role", ['token' => $mod, 'body' => ['role' => 'MODERATOR']])->assertStatus(403);
        $this->api('PATCH', "/admin/users/$id/role", ['token' => $mod, 'body' => ['role' => 'CONTRIBUTOR']])->assertJsonPath('role', 'CONTRIBUTOR');
        $this->api('GET', '/me', ['token' => $user->json('access_token')])->assertJsonPath('error.code', 'TOKEN_STALE');
        $jar = self::jar($user);
        $r = $this->api('POST', '/auth/refresh', ['cookies' => $jar, 'csrf' => $jar['csrf']])->assertStatus(200);
        $this->api('GET', '/me', ['token' => $r->json('access_token')])->assertJsonPath('role', 'CONTRIBUTOR');
    }

    public function test_admin_duoc_go_quyen_moderator(): void
    {
        [$admin, $mod] = $this->adminSetup();
        $modId = $this->api('GET', '/me', ['token' => $mod])->json('id');
        $this->api('PATCH', "/admin/users/$modId/role", ['token' => $admin, 'body' => ['role' => 'USER']])->assertStatus(200)->assertJsonPath('role', 'USER');
    }

    public function test_khong_tu_doi_role(): void
    {
        [$admin] = $this->adminSetup();
        $me = $this->api('GET', '/me', ['token' => $admin]);
        $this->api('PATCH', '/admin/users/'.$me->json('id').'/role', ['token' => $admin, 'body' => ['role' => 'USER']])->assertJsonPath('error.code', 'CANNOT_CHANGE_OWN_ROLE');
    }

    public function test_admin_khoa_tai_khoan_chan_ip_cai_dat_bao_mat(): void
    {
        [$admin, $mod, , $s] = $this->adminSetup();
        $this->registerVerified("victim$s@test.vn");
        $v = $this->token("victim$s@test.vn");
        $id = $this->api('GET', "/admin/users?q=victim$s@test.vn", ['token' => $admin])->json('data.0.id');
        $this->api('POST', "/admin/users/$id/lock", ['token' => $mod, 'body' => ['reason' => 'spam']])->assertStatus(403);
        $this->api('POST', "/admin/users/$id/lock", ['token' => $admin, 'body' => ['reason' => 'spam']])->assertStatus(200);
        $this->api('GET', '/me', ['token' => $v])->assertStatus(401);
        $this->assertSame('ACCOUNT_LOCKED', $this->login("victim$s@test.vn")->json('error.code'));

        $this->api('POST', '/admin/security/ip-blocks', ['token' => $admin, 'body' => ['cidr' => '10.0.0.0/8', 'reason' => 'quá rộng']])->assertStatus(400);
        $this->api('POST', '/admin/security/ip-blocks', ['token' => $admin, 'ip' => '198.51.100.9', 'body' => ['cidr' => '198.51.100.9', 'reason' => 'tự chặn']])->assertJsonPath('error.details.fields.cidr', 'Không thể chặn IP bạn đang dùng');
        $blocked = self::newIp();
        $this->api('POST', '/admin/security/ip-blocks', ['token' => $admin, 'body' => ['cidr' => $blocked, 'reason' => 'test']])->assertStatus(201);
        $this->api('GET', '/me', ['token' => $admin, 'ip' => $blocked])->assertJsonPath('error.code', 'IP_BLOCKED');

        $cfg = $this->api('GET', '/admin/settings/security', ['token' => $admin])->assertJsonPath('max_sessions_per_user', 3)->json();
        $this->api('PUT', '/admin/settings/security', ['token' => $admin, 'body' => ['signup_per_ip' => ['window_minutes' => 60, 'captcha_after' => 5, 'block_after' => 5]] + $cfg])->assertStatus(400);
    }

    public function test_scr39_chi_so_ip_su_kien_va_thoi_gian_khong_hoat_dong(): void
    {
        [$admin, $mod, $user] = $this->adminSetup();
        // Tạo một sự kiện dùng lại refresh token.
        $jar = self::jar($user);
        $this->api('POST', '/auth/refresh', ['cookies' => $jar, 'csrf' => $jar['csrf']]);
        $this->api('POST', '/auth/refresh', ['cookies' => $jar, 'csrf' => $jar['csrf']]);

        $this->api('GET', '/admin/security/summary', ['token' => $mod])->assertStatus(403);
        $sum = $this->api('GET', '/admin/security/summary', ['token' => $admin])->assertStatus(200);
        foreach (['active_sessions', 'failed_logins_24h', 'locked_accounts', 'blocked_ips'] as $k) {
            $this->assertIsInt($sum->json($k));
        }
        $ips = $this->api('GET', '/admin/security/ip-signups', ['token' => $admin])->assertStatus(200);
        foreach ($ips->json('data') as $row) {
            $this->assertContains($row['status'], ['BLOCKED', 'CAPTCHA', 'WATCH']);
            $this->assertNotEmpty($row['ip_masked']);
        }
        $reuse = collect($this->api('GET', '/admin/security/events?page_size=50', ['token' => $admin])->json('data'))->firstWhere('type', 'REFRESH_REUSE');
        $this->assertNotEmpty($reuse['user']['full_name']);
        $this->assertTrue(! $reuse['ip'] || str_contains($reuse['ip'], 'x'));

        $cfg = $this->api('GET', '/admin/settings/security', ['token' => $admin])->assertJsonPath('session_idle_days', 30)->json();
        $this->api('PUT', '/admin/settings/security', ['token' => $admin, 'body' => ['session_idle_days' => 7] + $cfg])->assertJsonPath('session_idle_days', 7);
        $this->api('PUT', '/admin/settings/security', ['token' => $admin, 'body' => ['session_idle_days' => 0] + $cfg])->assertStatus(400);
        $this->api('PUT', '/admin/settings/security', ['token' => $admin, 'body' => $cfg])->assertStatus(200);
    }

    public function test_chi_tiet_nguoi_dung_va_admin_tim_theo_ip_dang_ky(): void
    {
        [$admin, $mod, , $s] = $this->adminSetup();
        $u = User::query()->where('email', "usr$s@test.vn")->first();
        $this->api('GET', "/admin/users/$u->id", ['token' => $mod])->assertJsonPath('contributions_count', 0);
        $u->update(['signup_ip' => '203.0.113.77']);
        $this->assertCount(1, $this->api('GET', '/admin/users?q=203.0.113.77', ['token' => $admin])->json('data'));
        $this->assertCount(0, $this->api('GET', '/admin/users?q=203.0.113.77', ['token' => $mod])->json('data'));
    }

    public function test_xuat_excel_chi_admin(): void
    {
        [$admin, $mod] = $this->adminSetup();
        $this->api('GET', '/admin/users/export?format=xlsx', ['token' => $mod])->assertStatus(403);
        $r = $this->api('GET', '/admin/users/export?format=xlsx', ['token' => $admin])->assertStatus(200);
        $this->assertStringContainsString('spreadsheetml', $r->headers->get('Content-Type'));
    }

    // ───────── Chống tạo tài khoản hàng loạt từ 1 IP ─────────

    public function test_tu_tai_khoan_thu_4_trong_60_phut_phai_co_captcha(): void
    {
        $ip = '10.200.0.1';
        for ($i = 0; $i < 3; $i++) {
            $this->api('POST', '/auth/register', ['ip' => $ip, 'body' => ['full_name' => 'B', 'email' => "bot$i@test.vn", 'password' => self::PASS, 'confirm_password' => self::PASS, 'accept_terms' => true]])->assertStatus(202);
        }
        $this->api('POST', '/auth/register', ['ip' => $ip, 'body' => ['full_name' => 'B', 'email' => 'bot3@test.vn', 'password' => self::PASS, 'confirm_password' => self::PASS, 'accept_terms' => true]])
            ->assertStatus(428)->assertJsonPath('error.code', 'CAPTCHA_REQUIRED');
    }
}
