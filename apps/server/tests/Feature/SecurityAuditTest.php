<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * Rà soát bảo mật toàn hệ thống (docs/16): người dùng B không đọc, sửa, xóa được dữ liệu riêng của người dùng A
 * qua mọi API có tham số id; người chưa đăng nhập bị chặn; vai trò thấp không gọi được API quản trị.
 */
class SecurityAuditTest extends TestCase
{
    private static int $seq = 0;

    private function as(string $name, string $role = 'USER'): array
    {
        $email = 'sa.'.(++self::$seq).'.'.uniqid().'@test.vn';
        $this->registerVerified($email, $name);
        User::query()->where('email', $email)->update(['role' => $role]);

        return ['token' => $this->token($email), 'id' => User::query()->where('email', $email)->value('id'), 'email' => $email];
    }

    public function test_nguoi_dung_khac_khong_cham_duoc_du_lieu_rieng(): void
    {
        $a = $this->as('Chủ Dữ Liệu', 'CONTRIBUTOR');
        $b = $this->as('Người Lạ');
        $mod = $this->as('Kiểm Duyệt', 'MODERATOR');

        // Dữ liệu của A: tệp tải lên, phiên chat AI, bài đăng + bình luận, thông báo, phiên đăng nhập.
        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
        $up = $this->call('POST', '/api/v1/uploads', ['purpose' => 'avatar'], [], ['file' => UploadedFile::fake()->createWithContent('a.png', $png)], ['REMOTE_ADDR' => '10.9.9.9', 'HTTP_AUTHORIZATION' => "Bearer {$a['token']}", 'HTTP_ACCEPT' => 'application/json']);
        $fileId = $up->json('upload_id');
        $this->assertNotNull($fileId, $up->getContent());
        $chat = $this->api('POST', '/ai/chat/sessions', ['token' => $a['token']])->assertStatus(201)->json('id');
        $cid = $this->api('POST', '/contributions', ['token' => $a['token'], 'body' => ['type' => 'POST', 'title' => 'Bài của A', 'skills' => [], 'body' => 'Nội dung', 'copyright_confirmed' => true]])->json('id');
        $this->api('POST', "/contributions/$cid/submit", ['token' => $a['token']])->assertOk();
        $this->api('POST', "/mod/contents/$cid/approve", ['token' => $mod['token']])->assertOk();
        $postId = DB::table('contents')->where('id', $cid)->value('post_id');
        $comment = $this->api('POST', "/posts/$postId/comments", ['token' => $a['token'], 'body' => ['body' => 'Bình luận của A']])->assertStatus(201)->json('id');
        $this->api('POST', "/posts/$postId/comments", ['token' => $b['token'], 'body' => ['body' => 'B trả lời']])->assertStatus(201);
        $note = $this->api('GET', '/notifications', ['token' => $a['token']])->json('data.0.id');
        $this->assertNotNull($note);
        $sid = DB::table('sessions')->where('user_id', $a['id'])->whereNull('revoked_at')->value('id');

        $t = ['token' => $b['token']];
        $denied = fn ($r) => $this->assertContains($r->status(), [403, 404], $r->getContent());
        $denied($this->api('GET', "/files/$fileId/url", $t));
        $denied($this->api('GET', "/ai/chat/sessions/$chat/messages", $t));
        $denied($this->api('POST', "/ai/chat/sessions/$chat/messages", $t + ['body' => ['content' => 'xin chào']]));
        $denied($this->api('DELETE', "/ai/chat/sessions/$chat", $t));
        $denied($this->api('PATCH', "/comments/$comment", $t + ['body' => ['body' => 'Sửa trộm']]));
        $denied($this->api('DELETE', "/comments/$comment", $t));
        $denied($this->api('GET', "/contributions/$cid", $t));
        $denied($this->api('POST', "/notifications/$note/read", $t));
        $denied($this->api('DELETE', "/me/sessions/$sid", $t));

        // Dữ liệu của A không đổi.
        $this->assertSame('Bình luận của A', DB::table('comments')->where('id', $comment)->value('body'));
        $this->assertNull(DB::table('notifications')->where('id', $note)->value('read_at'));
        $this->assertNull(DB::table('sessions')->where('id', $sid)->value('revoked_at'));
        $this->assertSame(1, DB::table('chat_sessions')->where('id', $chat)->count());
    }

    public function test_chua_dang_nhap_va_vai_tro_thap_bi_chan(): void
    {
        foreach ([['GET', '/me'], ['GET', '/me/dashboard'], ['GET', '/friends'], ['GET', '/conversations'], ['GET', '/notifications'], ['POST', '/attempts'], ['GET', '/posts'], ['GET', '/courses']] as [$m, $p]) {
            $this->assertSame(401, $this->api($m, $p)->status(), "$m $p");
        }
        $u = $this->as('Người Học');
        $con = $this->as('Cộng Tác', 'CONTRIBUTOR');
        $mod = $this->as('Kiểm Duyệt', 'MODERATOR');
        foreach (['/mod/library', '/mod/reports', '/admin/users', '/admin/overview'] as $p) {
            $this->assertSame(403, $this->api('GET', $p, ['token' => $u['token']])->status(), $p);
            $this->assertSame(403, $this->api('GET', $p, ['token' => $con['token']])->status(), $p);
        }
        $this->assertSame(403, $this->api('POST', '/contributions', ['token' => $u['token'], 'body' => ['type' => 'POST', 'title' => 'x']])->status());
        // Moderator được xem danh sách người dùng (SCR12) nhưng không xuất dữ liệu, không đổi vai trò.
        $this->assertSame(403, $this->api('GET', '/admin/users/export', ['token' => $mod['token']])->status());
        $this->assertSame(403, $this->api('PATCH', "/admin/users/{$u['id']}/role", ['token' => $mod['token'], 'body' => ['role' => 'ADMIN', 'reason' => 'x']])->status());

        // Token giả / hết hạn.
        $this->assertSame(401, $this->api('GET', '/me', ['token' => 'abc.def.ghi'])->status());
        // Phản hồi luôn có header bảo mật.
        $r = $this->api('GET', '/realtime/config');
        $this->assertSame('nosniff', $r->headers->get('X-Content-Type-Options'));
    }

    public function test_anh_dai_dien_md06_va_tim_kiem_chung_dd11(): void
    {
        $a = $this->as('Ảnh Đại Diện');
        $b = $this->as('Người Khác');
        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
        $up = fn ($t, $purpose = 'avatar') => $this->call('POST', '/api/v1/uploads', ['purpose' => $purpose], [], ['file' => UploadedFile::fake()->createWithContent('a.png', $png)], ['REMOTE_ADDR' => '10.9.9.9', 'HTTP_AUTHORIZATION' => "Bearer $t", 'HTTP_ACCEPT' => 'application/json'])->json('upload_id');

        // Không dùng được tệp của người khác hoặc tệp sai mục đích.
        $this->assertSame(400, $this->api('PUT', '/me/avatar', ['token' => $a['token'], 'body' => ['upload_id' => $up($b['token'])]])->status());
        $this->assertSame(400, $this->api('PUT', '/me/avatar', ['token' => $a['token'], 'body' => ['upload_id' => $up($a['token'], 'handwriting')]])->status());
        $first = $up($a['token']);
        $r = $this->api('PUT', '/me/avatar', ['token' => $a['token'], 'body' => ['upload_id' => $first]])->assertOk();
        $this->assertStringStartsWith('/api/v1/files/raw?', $r->json('avatar_url'));
        $this->assertStringStartsWith('/api/v1/files/raw?', $this->api('GET', '/me', ['token' => $a['token']])->json('avatar_url'));
        // Đổi ảnh lần hai: bản ghi ảnh cũ bị xóa.
        $this->api('PUT', '/me/avatar', ['token' => $a['token'], 'body' => ['upload_id' => $up($a['token'])]])->assertOk();
        $this->assertSame(0, DB::table('uploads')->where('id', $first)->count());

        // DD11: đủ 4 nhóm, không trả email, chỉ nội dung đã xuất bản; tối thiểu 2 ký tự.
        $this->assertSame(400, $this->api('GET', '/search?q=a', ['token' => $b['token']])->status());
        $s = $this->api('GET', '/search?q='.urlencode('Ảnh Đại'), ['token' => $b['token']])->assertOk();
        $this->assertSame(['EXAM', 'COURSE', 'POST', 'USER'], array_keys($s->json()));
        $this->assertSame($a['id'], $s->json('USER.0.id'));
        $this->assertSame('NONE', $s->json('USER.0.relation'));
        $this->assertNull($s->json('USER.0.streak_days'));
        $this->assertArrayNotHasKey('email', $s->json('USER.0'));
        $this->assertCount(0, $this->api('GET', '/search?q='.urlencode(substr($a['email'], 0, 6)), ['token' => $b['token']])->json('USER'));
        $this->assertCount(1, $this->api('GET', '/search?q='.urlencode($a['email']), ['token' => $b['token']])->json('USER'));
    }

    public function test_trang_chu_scr44(): void
    {
        $u = $this->as('Trang Chủ');
        $h = $this->api('GET', '/me/home', ['token' => $u['token']])->assertOk();
        $this->assertSame('Trang Chủ', $h->json('name'));
        $this->assertSame(['total' => 0, 'avg_band' => null, 'best_band' => null], $h->json('summary'));
        $this->assertNull($h->json('goal'));
        $this->assertNull($h->json('recommendation'));
        $this->assertIsArray($h->json('exams'));
        $this->assertSame([], $h->json('courses'));
        $this->assertSame(401, $this->api('GET', '/me/home')->status());
    }
}
