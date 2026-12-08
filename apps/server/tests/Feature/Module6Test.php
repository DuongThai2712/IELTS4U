<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\Social\SocialService;
use App\Services\Social\StudyReminder;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Kiểm thử Module 6: bạn bè, lời mời, nhắn tin (mã hóa, chỉ đọc, thu hồi, báo cáo), thông báo, streak, nhắc học, realtime auth. */
class Module6Test extends TestCase
{
    private static int $seq = 0;

    private function as(string $name, string $role = 'USER'): array
    {
        $email = 'm6.'.(++self::$seq).'.'.uniqid().'@test.vn';
        $this->registerVerified($email, $name);
        User::query()->where('email', $email)->update(['role' => $role]);

        return ['token' => $this->token($email), 'id' => User::query()->where('email', $email)->value('id'), 'email' => $email];
    }

    private function befriend(array $a, array $b): void
    {
        $id = $this->api('POST', '/friend-requests', ['token' => $a['token'], 'body' => ['to_user_id' => $b['id']]])->assertStatus(201)->json('id');
        $this->api('POST', "/friend-requests/$id/accept", ['token' => $b['token']])->assertOk();
    }

    public function test_tim_ban_loi_moi_chap_nhan_tu_choi_thu_hoi_huy_ket_ban_va_thong_bao(): void
    {
        $a = $this->as('Lê Minh Sáu');
        $b = $this->as('Trần Hoa Sáu');
        $c = $this->as('Phạm Duy Sáu');

        // Tìm: tên một phần, email phải trùng khớp hoàn toàn; không trả email.
        $this->assertSame(400, $this->api('GET', '/users/search?q=a', ['token' => $a['token']])->status());
        $s = $this->api('GET', '/users/search?q=Hoa Sáu', ['token' => $a['token']])->assertOk();
        $this->assertSame($b['id'], $s->json('data.0.id'));
        $this->assertSame('NONE', $s->json('data.0.relation'));
        $this->assertArrayNotHasKey('email', $s->json('data.0'));
        $this->assertCount(0, $this->api('GET', '/users/search?q='.urlencode(substr($b['email'], 0, 8)), ['token' => $a['token']])->json('data'));
        $this->assertCount(1, $this->api('GET', '/users/search?q='.urlencode($b['email']), ['token' => $a['token']])->json('data'));

        // Gửi lời mời → NT-01; gửi trùng 409; tự mời 400.
        $rid = $this->api('POST', '/friend-requests', ['token' => $a['token'], 'body' => ['to_user_id' => $b['id']]])->assertStatus(201)->json('id');
        $this->assertSame(409, $this->api('POST', '/friend-requests', ['token' => $a['token'], 'body' => ['to_user_id' => $b['id']]])->status());
        $this->assertSame(400, $this->api('POST', '/friend-requests', ['token' => $a['token'], 'body' => ['to_user_id' => $a['id']]])->status());
        $n = $this->api('GET', '/notifications', ['token' => $b['token']])->assertOk();
        $this->assertSame('FRIEND_REQUEST_RECEIVED', $n->json('data.0.type'));
        $this->assertSame('Lê Minh Sáu đã gửi lời mời kết bạn', $n->json('data.0.text'));
        $this->assertSame(1, $n->json('meta.unread_count'));
        $this->assertSame(['received' => 1, 'sent' => 0], $this->api('GET', '/friend-requests?direction=received', ['token' => $b['token']])->json('meta.counts'));
        $this->assertSame('REQUEST_SENT', $this->api('GET', "/users/{$b['id']}/profile", ['token' => $a['token']])->json('relation'));

        // Người nhận không thu hồi được; người gửi không chấp nhận được.
        $this->assertSame(404, $this->api('DELETE', "/friend-requests/$rid", ['token' => $b['token']])->status());
        $this->assertSame(404, $this->api('POST', "/friend-requests/$rid/accept", ['token' => $a['token']])->status());
        $this->api('POST', "/friend-requests/$rid/accept", ['token' => $b['token']])->assertOk()->assertJsonPath('relation', 'FRIENDS');
        $this->assertSame('FRIEND_REQUEST_ACCEPTED', $this->api('GET', '/notifications', ['token' => $a['token']])->json('data.0.type'));
        $this->assertSame(0, $this->api('GET', '/notifications?unread_only=1', ['token' => $b['token']])->json('meta.unread_count'), 'NT-01 tự đọc khi chấp nhận');

        // Danh sách bạn: streak, online; hồ sơ không có email.
        SocialService::learned($b['id']);
        DB::table('learning_days')->insert(['user_id' => $b['id'], 'day' => CarbonImmutable::now('Asia/Ho_Chi_Minh')->subDay()->format('Y-m-d')]);
        $f = $this->api('GET', '/friends', ['token' => $a['token']])->assertOk();
        $this->assertSame(1, $f->json('meta.total'));
        $this->assertSame(2, $f->json('data.0.streak_days'));
        $this->assertTrue($f->json('data.0.is_online'));
        $p = $this->api('GET', "/users/{$b['id']}/profile", ['token' => $a['token']])->assertOk();
        $this->assertSame('FRIENDS', $p->json('relation'));
        $this->assertArrayNotHasKey('email', $p->json());
        $this->assertNull($this->api('GET', "/users/{$b['id']}/profile", ['token' => $c['token']])->json('is_online'), 'người lạ không thấy online');

        // Lời mời chéo: C mời A, A mời lại C → tự thành bạn.
        $this->api('POST', '/friend-requests', ['token' => $c['token'], 'body' => ['to_user_id' => $a['id']]])->assertStatus(201);
        $this->api('POST', '/friend-requests', ['token' => $a['token'], 'body' => ['to_user_id' => $c['id']]])->assertOk()->assertJsonPath('relation', 'FRIENDS');

        // Thu hồi lời mời → thông báo của người nhận bị gỡ; từ chối không báo cho người gửi.
        $d = $this->as('Vũ Nam Sáu');
        $r2 = $this->api('POST', '/friend-requests', ['token' => $b['token'], 'body' => ['to_user_id' => $d['id']]])->json('id');
        $this->api('DELETE', "/friend-requests/$r2", ['token' => $b['token']])->assertNoContent();
        $this->assertSame(0, $this->api('GET', '/notifications', ['token' => $d['token']])->json('meta.unread_count'));
        $r3 = $this->api('POST', '/friend-requests', ['token' => $d['token'], 'body' => ['to_user_id' => $b['id']]])->json('id');
        $this->api('POST', "/friend-requests/$r3/decline", ['token' => $b['token']])->assertNoContent();
        $this->assertSame(0, $this->api('GET', '/notifications', ['token' => $d['token']])->json('meta.unread_count'));

        // Hủy kết bạn.
        $this->api('DELETE', "/friends/{$b['id']}", ['token' => $a['token']])->assertNoContent();
        $this->assertSame(404, $this->api('DELETE', "/friends/{$b['id']}", ['token' => $a['token']])->status());
        $this->assertSame(1, $this->api('GET', '/friends', ['token' => $a['token']])->json('meta.total'));
    }

    public function test_nhan_tin_ma_hoa_da_xem_thu_hoi_chi_doc_bao_cao_va_huy_hieu(): void
    {
        $a = $this->as('Người Gửi');
        $b = $this->as('Người Nhận');
        $x = $this->as('Người Lạ');
        $this->assertSame(403, $this->api('POST', '/conversations', ['token' => $a['token'], 'body' => ['user_id' => $x['id']]])->status());
        $this->befriend($a, $b);
        $cid = $this->api('POST', '/conversations', ['token' => $a['token'], 'body' => ['user_id' => $b['id']]])->assertOk()->json('id');
        $this->assertSame($cid, $this->api('POST', '/conversations', ['token' => $b['token'], 'body' => ['user_id' => $a['id']]])->json('id'), 'cùng một hội thoại 1-1');
        $this->assertSame(404, $this->api('GET', "/conversations/$cid/messages", ['token' => $x['token']])->status());

        $m1 = $this->api('POST', "/conversations/$cid/messages", ['token' => $a['token'], 'body' => ['client_message_id' => 'c1', 'body' => 'Ôn Writing không?']])->assertStatus(201);
        // Gửi lại cùng client_message_id không tạo tin mới.
        $this->assertSame($m1->json('id'), $this->api('POST', "/conversations/$cid/messages", ['token' => $a['token'], 'body' => ['client_message_id' => 'c1', 'body' => 'Ôn Writing không?']])->json('id'));
        $this->assertSame(400, $this->api('POST', "/conversations/$cid/messages", ['token' => $a['token'], 'body' => ['client_message_id' => 'c2', 'body' => '   ']])->status());
        $this->assertSame(400, $this->api('POST', "/conversations/$cid/messages", ['token' => $a['token'], 'body' => ['client_message_id' => 'c3', 'body' => str_repeat('x', 2001)]])->status());
        $this->api('POST', "/conversations/$cid/messages", ['token' => $a['token'], 'body' => ['client_message_id' => 'c4', 'body' => 'Tin thứ hai']])->assertStatus(201);

        // Lưu ở dạng mã hóa.
        $raw = DB::table('messages')->where('id', $m1->json('id'))->value('body_enc');
        $this->assertStringNotContainsString('Writing', $raw);

        // Người nhận: 1 hội thoại chưa đọc, 2 tin; thông báo gộp theo hội thoại.
        $this->assertSame(['messages' => 1, 'notifications' => 1], $this->api('GET', '/me/badges', ['token' => $b['token']])->json());
        $list = $this->api('GET', '/conversations', ['token' => $b['token']])->assertOk();
        $this->assertSame(2, $list->json('data.0.unread_count'));
        $this->assertSame('Tin thứ hai', $list->json('data.0.last_message'));
        $this->assertSame('Bạn: Tin thứ hai', $this->api('GET', '/conversations', ['token' => $a['token']])->json('data.0.last_message'));
        $this->assertSame(1, DB::table('notifications')->where(['user_id' => $b['id'], 'type' => 'MESSAGE_RECEIVED'])->count());
        $this->assertSame('Tin nhắn mới từ Người Gửi: "Tin thứ hai"', $this->api('GET', '/notifications', ['token' => $b['token']])->json('data.0.text'));
        $this->assertCount(0, $this->api('GET', '/conversations?q=Lạ', ['token' => $b['token']])->json('data'));

        // Đã xem.
        $msgs = $this->api('GET', "/conversations/$cid/messages", ['token' => $b['token']])->assertOk();
        $this->assertSame('Tin thứ hai', $msgs->json('data.0.body'));
        $this->api('POST', "/conversations/$cid/read", ['token' => $b['token'], 'body' => ['last_read_message_id' => $msgs->json('data.0.id')]])->assertOk();
        $this->assertSame(['messages' => 0, 'notifications' => 0], $this->api('GET', '/me/badges', ['token' => $b['token']])->json());
        $this->assertSame($msgs->json('data.0.id'), $this->api('GET', "/conversations/$cid/messages", ['token' => $a['token']])->json('other_last_read_id'));

        // Báo cáo tin của người kia; không báo cáo được tin của mình.
        $this->api('POST', '/reports', ['token' => $b['token'], 'body' => ['target_type' => 'MESSAGE', 'target_id' => $m1->json('id'), 'reason_code' => 'HARASSMENT']])->assertStatus(201);
        $this->assertSame(400, $this->api('POST', '/reports', ['token' => $a['token'], 'body' => ['target_type' => 'MESSAGE', 'target_id' => $m1->json('id'), 'reason_code' => 'SPAM']])->status());
        $this->assertSame(404, $this->api('POST', '/reports', ['token' => $x['token'], 'body' => ['target_type' => 'MESSAGE', 'target_id' => $m1->json('id'), 'reason_code' => 'SPAM']])->status());

        // Thu hồi: chỉ người gửi.
        $this->assertSame(404, $this->api('DELETE', '/messages/'.$m1->json('id'), ['token' => $b['token']])->status());
        $this->api('DELETE', '/messages/'.$m1->json('id'), ['token' => $a['token']])->assertNoContent();
        $after = collect($this->api('GET', "/conversations/$cid/messages", ['token' => $b['token']])->json('data'))->firstWhere('id', $m1->json('id'));
        $this->assertTrue($after['deleted']);
        $this->assertNull($after['body']);

        // Hủy kết bạn → chỉ đọc; lịch sử vẫn xem được.
        $this->api('DELETE', "/friends/{$a['id']}", ['token' => $b['token']])->assertNoContent();
        $this->assertTrue($this->api('GET', "/conversations/$cid", ['token' => $a['token']])->json('read_only'));
        $this->assertSame(403, $this->api('POST', "/conversations/$cid/messages", ['token' => $a['token'], 'body' => ['client_message_id' => 'c5', 'body' => 'Còn đó không?']])->status());
        $this->assertCount(2, $this->api('GET', "/conversations/$cid/messages", ['token' => $a['token']])->json('data'));
    }

    public function test_thong_bao_duyet_doi_vai_tro_canh_bao_tra_loi_bai_dang_nhac_hoc_va_realtime_auth(): void
    {
        $u = $this->as('Người Học Sáu', 'CONTRIBUTOR');
        $mod = $this->as('Kiểm Duyệt Sáu', 'MODERATOR');
        $admin = $this->as('Quản Trị Sáu', 'ADMIN');

        // NT-04 / NT-05.
        $mk = fn ($t) => $this->api('POST', '/contributions', ['token' => $u['token'], 'body' => ['type' => 'POST', 'title' => $t, 'skills' => [], 'body' => 'Nội dung', 'copyright_confirmed' => true]])->json('id');
        $c1 = $mk('Mẹo nghe');
        $this->api('POST', "/contributions/$c1/submit", ['token' => $u['token']])->assertOk();
        $this->api('POST', "/mod/contents/$c1/approve", ['token' => $mod['token']])->assertOk();
        $c2 = $mk('Mẹo đọc');
        $this->api('POST', "/contributions/$c2/submit", ['token' => $u['token']])->assertOk();
        $this->api('POST', "/mod/contents/$c2/reject", ['token' => $mod['token'], 'body' => ['reason_code' => 'WRONG_ANSWER', 'comment' => 'Sai đáp án câu 12, hãy sửa lại.']])->assertOk();
        $texts = collect($this->api('GET', '/notifications', ['token' => $u['token']])->json('data'))->pluck('text', 'type');
        $this->assertSame('Nội dung "Mẹo nghe" của bạn đã được duyệt', $texts['CONTENT_APPROVED']);
        $this->assertSame('Nội dung "Mẹo đọc" bị từ chối: Sai đáp án câu 12, hãy sửa lại.', $texts['CONTENT_REJECTED']);

        // NT-06.
        $this->api('PATCH', "/admin/users/{$u['id']}/role", ['token' => $admin['token'], 'body' => ['role' => 'MODERATOR', 'reason' => 'Thăng cấp']])->assertOk();
        $n = $this->api('GET', '/notifications', ['token' => $this->token($u['email'])])->json('data.0');
        $this->assertSame(['ROLE_CHANGED', 'Vai trò của bạn đã thay đổi thành Moderator'], [$n['type'], $n['text']]);
        $u['token'] = $this->token($u['email']);

        // POST_REPLY + CONTENT_WARNING.
        $postId = DB::table('contents')->where('id', $c1)->value('post_id');
        $other = $this->as('Bình Luận Sáu');
        $this->api('POST', "/posts/$postId/comments", ['token' => $other['token'], 'body' => ['body' => 'Hay quá!']])->assertStatus(201);
        $this->assertSame('POST_REPLY', $this->api('GET', '/notifications', ['token' => $u['token']])->json('data.0.type'));
        $this->api('POST', '/reports', ['token' => $other['token'], 'body' => ['target_type' => 'POST', 'target_id' => $postId, 'reason_code' => 'SPAM']])->assertStatus(201);
        $this->api('POST', "/mod/reports/POST/$postId/resolve", ['token' => $admin['token'], 'body' => ['action' => 'WARN_AUTHOR', 'note' => 'Vui lòng không quảng cáo']])->assertOk();
        $w = $this->api('GET', '/notifications', ['token' => $u['token']])->json('data.0');
        $this->assertSame('CONTENT_WARNING', $w['type']);
        $this->assertStringContainsString('Vui lòng không quảng cáo', $w['text']);

        // Đọc tất cả.
        $this->api('POST', '/notifications/read-all', ['token' => $u['token']])->assertNoContent();
        $this->assertSame(0, $this->api('GET', '/notifications', ['token' => $u['token']])->json('meta.unread_count'));

        // Nhắc học: đúng giờ, chưa học hôm nay → 1 thông báo; chạy lại không gửi trùng; đã học → không nhắc.
        $this->api('PUT', '/me/goals', ['token' => $other['token'], 'body' => ['target_band' => '7.0', 'priority_skills' => [], 'reminder' => ['enabled' => true, 'time' => '20:00']]])->assertOk();
        DB::table('learning_goals')->where('user_id', $other['id'])->update(['reminder_enabled' => true, 'reminder_time' => '20:00', 'reminder_timezone' => 'Asia/Ho_Chi_Minh']);
        $at = CarbonImmutable::parse('2026-12-05 20:05', 'Asia/Ho_Chi_Minh')->utc();
        $svc = app(StudyReminder::class);
        $before = DB::table('notifications')->where(['user_id' => $other['id'], 'type' => 'STUDY_REMINDER'])->count();
        $svc->run($at);
        $svc->run($at->addMinute());
        $this->assertSame($before + 1, DB::table('notifications')->where(['user_id' => $other['id'], 'type' => 'STUDY_REMINDER'])->count());
        DB::table('learning_days')->insertOrIgnore(['user_id' => $other['id'], 'day' => '2026-12-06']);
        $svc->run(CarbonImmutable::parse('2026-12-06 20:01', 'Asia/Ho_Chi_Minh')->utc());
        $this->assertSame($before + 1, DB::table('notifications')->where(['user_id' => $other['id'], 'type' => 'STUDY_REMINDER'])->count());

        // Realtime: chỉ được nghe kênh của chính mình.
        $this->api('GET', '/realtime/config')->assertOk();
        $this->assertSame(403, $this->api('POST', '/broadcasting/auth', ['token' => $u['token'], 'body' => ['socket_id' => '123.456', 'channel_name' => "private-user.{$other['id']}"]])->status());
        $ok = $this->api('POST', '/broadcasting/auth', ['token' => $u['token'], 'body' => ['socket_id' => '123.456', 'channel_name' => "private-user.{$u['id']}"]]);
        $this->assertSame(200, $ok->status(), $ok->getContent());
        $this->assertStringContainsString(':', $ok->json('auth'));
    }
}
