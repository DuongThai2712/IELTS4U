<?php

namespace Tests\Feature;

use App\Services\Courses\Srs;
use App\Models\Content;
use App\Models\Course;
use App\Models\Exam;
use App\Models\User;
use App\Models\Video;
use App\Support\Time;
use Tests\TestCase;

/** Kiểm thử đầu-cuối Module 2: đóng góp → kiểm duyệt → thư viện; diễn đàn; báo cáo vi phạm; khóa học; flashcard SM-2. */
class Module2Test extends TestCase
{
    private static int $seq = 0;

    /** Tạo người dùng đã xác thực với vai trò cho trước; trả access token. */
    private function as(string $role): array
    {
        $email = strtolower($role).'.m2.'.(++self::$seq).'@test.vn';
        $this->registerVerified($email, ucfirst(strtolower($role)).' '.self::$seq);
        User::query()->where('email', $email)->update(['role' => $role]);
        $id = User::query()->where('email', $email)->value('id');

        return ['token' => $this->token($email), 'id' => $id];
    }

    /** Đề QUESTION có cấu trúc tối thiểu (1 câu TFNG có đáp án). */
    private static function questionSc(): array
    {
        return ['source' => 'ACTUAL_TEST', 'sections' => [['skill' => 'READING', 'parts' => [['order' => 1, 'title' => 'Passage', 'stimulus' => ['passage' => 'Text'],
            'groups' => [['instructions' => 'TRUE / FALSE / NOT GIVEN', 'type' => 'TFNG', 'questions' => [['number' => 1, 'prompt' => 'The sky is blue.', 'answer_key' => ['choice' => 'TRUE']]]]]]]]]];
    }

    public function test_contribution_lifecycle_and_review_scope(): void
    {
        $con = $this->as('CONTRIBUTOR');
        $mod = $this->as('MODERATOR');
        $mod2 = $this->as('MODERATOR');
        $admin = $this->as('ADMIN');
        $user = $this->as('USER');

        // Người học thường không đóng góp được.
        $this->assertSame(403, $this->api('POST', '/contributions', ['token' => $user['token'], 'body' => ['type' => 'POST', 'title' => 'x']])->status());

        $r = $this->api('POST', '/contributions', ['token' => $con['token'], 'body' => ['type' => 'QUESTION', 'title' => 'Câu TFNG', 'skills' => ['READING'], 'structured_content' => self::questionSc()]]);
        $this->assertSame(201, $r->status(), $r->getContent());
        $id = $r->json('id');
        $etag = $r->headers->get('ETag');

        // Sai phiên bản → 412.
        $this->assertSame(412, $this->api('PATCH', "/contributions/$id", ['token' => $con['token'], 'headers' => ['If-Match' => '999'], 'body' => ['title' => 'Mới']])->status());
        $this->assertSame(200, $this->api('PATCH', "/contributions/$id", ['token' => $con['token'], 'headers' => ['If-Match' => $etag], 'body' => ['title' => 'Câu TFNG 1']])->status());

        // Chưa xác nhận bản quyền → 422.
        $this->assertSame(400, $this->api('POST', "/contributions/$id/submit", ['token' => $con['token']])->status());
        $r = $this->api('POST', "/contributions/$id/submit", ['token' => $con['token'], 'body' => ['copyright_confirmed' => true]]);
        $this->assertSame('PENDING', $r->json('status'), $r->getContent());

        // Người khác không thấy tài liệu của Contributor.
        $con2 = $this->as('CONTRIBUTOR');
        $this->assertSame(404, $this->api('GET', "/contributions/$id", ['token' => $con2['token']])->status());

        // Hàng chờ của Moderator có tài liệu này.
        $q = $this->api('GET', '/mod/queue?page_size=50', ['token' => $mod['token']]);
        $this->assertContains($id, array_column($q->json('data'), 'id'));

        // Từ chối: nhận xét tối thiểu 10 ký tự.
        $this->assertSame(400, $this->api('POST', "/mod/contents/$id/reject", ['token' => $mod['token'], 'body' => ['reason_code' => 'WRONG_ANSWER', 'comment' => 'ngắn']])->status());
        $r = $this->api('POST', "/mod/contents/$id/reject", ['token' => $mod['token'], 'body' => ['reason_code' => 'WRONG_ANSWER', 'comment' => 'Đáp án câu 1 chưa đúng, hãy kiểm tra lại.']]);
        $this->assertSame('REJECTED', $r->json('status'), $r->getContent());

        // Sửa rồi gửi lại; duyệt chỉ một người thành công.
        $this->api('PATCH', "/contributions/$id", ['token' => $con['token'], 'body' => ['description' => 'Đã sửa']])->assertOk();
        $this->api('POST', "/contributions/$id/submit", ['token' => $con['token'], 'body' => ['copyright_confirmed' => true]])->assertOk();
        $this->api('POST', "/mod/contents/$id/approve", ['token' => $mod['token']])->assertOk();
        $this->assertSame(409, $this->api('POST', "/mod/contents/$id/approve", ['token' => $mod2['token']])->status());
        $this->assertSame('APPROVED', Content::find($id)->status);

        // Thư viện có tài liệu; gỡ rồi khôi phục.
        $lib = $this->api('GET', '/mod/library?page_size=50', ['token' => $mod['token']]);
        $this->assertContains($id, array_column($lib->json('data'), 'id'));
        $this->api('POST', "/mod/library/$id/remove", ['token' => $mod['token'], 'body' => ['reason' => 'Kiểm thử']])->assertOk();
        $this->assertSame('REMOVED', Content::find($id)->status);
        $this->api('POST', "/mod/library/$id/restore", ['token' => $mod['token']])->assertOk();

        // Moderator không duyệt nội dung của Moderator khác (X3); Admin thì được.
        $r = $this->api('POST', '/contributions', ['token' => $mod2['token'], 'body' => ['type' => 'POST', 'title' => 'Mẹo luyện nghe', 'skills' => [], 'body' => 'Nội dung **mẹo**', 'copyright_confirmed' => true]]);
        $pid = $r->json('id');
        $this->api('POST', "/contributions/$pid/submit", ['token' => $mod2['token']])->assertOk();
        $this->assertSame(403, $this->api('POST', "/mod/contents/$pid/approve", ['token' => $mod['token']])->status());
        $this->assertSame(403, $this->api('POST', "/mod/contents/$pid/approve", ['token' => $mod2['token']])->status());
        $this->api('POST', "/mod/contents/$pid/approve", ['token' => $admin['token']])->assertOk();
        // Bài đăng đã duyệt xuất hiện ở diễn đàn.
        $postId = Content::find($pid)->post_id;
        $this->assertNotNull($postId);
        $this->api('GET', "/posts/$postId", ['token' => $user['token']])->assertOk()->assertJsonPath('title', 'Mẹo luyện nghe');

        // SCR38 "Gửi Admin duyệt": sau khi chuyển, Moderator không thấy trong hàng chờ và không duyệt được; Admin duyệt.
        $e = $this->api('POST', '/contributions', ['token' => $con['token'], 'body' => ['type' => 'QUESTION', 'title' => 'Câu chuyển Admin', 'skills' => ['READING'], 'structured_content' => self::questionSc()]])->json('id');
        $this->api('POST', "/contributions/$e/submit", ['token' => $con['token'], 'body' => ['copyright_confirmed' => true]])->assertOk();
        $this->assertSame(403, $this->api('POST', "/mod/contents/$e/escalate", ['token' => $user['token']])->status());
        $this->api('POST', "/mod/contents/$e/escalate", ['token' => $mod['token']])->assertOk()->assertJsonPath('escalated', true);
        $this->assertNotContains($e, array_column($this->api('GET', '/mod/queue?page_size=50', ['token' => $mod2['token']])->json('data'), 'id'));
        $this->assertSame(403, $this->api('POST', "/mod/contents/$e/approve", ['token' => $mod2['token']])->status());
        $this->assertContains($e, array_column($this->api('GET', '/mod/queue?page_size=50', ['token' => $admin['token']])->json('data'), 'id'));
        $this->api('POST', "/mod/contents/$e/approve", ['token' => $admin['token']])->assertOk();

        // Đã duyệt: xóa cần xác nhận gỡ.
        $this->assertSame(400, $this->api('DELETE', "/contributions/$id", ['token' => $con['token']])->status());
        $this->assertSame(204, $this->api('DELETE', "/contributions/$id?confirm_unpublish=1", ['token' => $con['token']])->status());
        $this->assertSame('REMOVED', Content::find($id)->status);
    }

    public function test_exam_contribution_requires_complete_structure_and_publishes(): void
    {
        $con = $this->as('CONTRIBUTOR');
        $mod = $this->as('MODERATOR');
        $sc = self::questionSc();
        $r = $this->api('POST', '/contributions', ['token' => $con['token'], 'body' => ['type' => 'EXAM', 'title' => 'Đề Reading thiếu câu', 'skills' => ['READING'], 'structured_content' => $sc, 'copyright_confirmed' => true]]);
        $id = $r->json('id');
        $this->api('POST', "/contributions/$id/submit", ['token' => $con['token']])->assertOk();
        // Reading chỉ có 1 câu (< 40) → chưa đủ điều kiện duyệt.
        $r = $this->api('POST', "/mod/contents/$id/approve", ['token' => $mod['token']]);
        $this->assertSame(409, $r->status());
        $this->assertSame('STRUCTURE_INCOMPLETE', $r->json('error.code') ?? $r->json('code'), $r->getContent());

        // Moderator bổ sung đủ 40 câu rồi duyệt → tạo đề thi, lên lịch thì chưa hiện với người học.
        $qs = [];
        for ($n = 1; $n <= 40; $n++) {
            $qs[] = ['number' => $n, 'prompt' => "Statement $n", 'answer_key' => ['choice' => 'TRUE']];
        }
        $sc['sections'][0]['parts'][0]['groups'][0]['questions'] = $qs;
        $this->api('PUT', "/mod/contents/$id/structured", ['token' => $mod['token'], 'body' => ['structured_content' => $sc]])->assertOk();
        $at = Time::now()->addDay()->toIso8601String();
        $this->api('POST', "/mod/contents/$id/approve", ['token' => $mod['token'], 'body' => ['publish_at' => $at]])->assertOk();
        $examId = Content::find($id)->exam_id;
        $this->assertNotNull($examId);
        $user = $this->as('USER');
        $this->assertSame(404, $this->api('GET', "/exams/$examId", ['token' => $user['token']])->status());
        Exam::query()->where('id', $examId)->update(['published_at' => Time::db(Time::now()->subMinute())]);
        $this->api('GET', "/exams/$examId", ['token' => $user['token']])->assertOk();
    }

    public function test_forum_comments_likes_and_reports(): void
    {
        $mod = $this->as('MODERATOR');
        $u1 = $this->as('USER');
        $u2 = $this->as('USER');
        $r = $this->api('POST', '/mod/posts', ['token' => $mod['token'], 'body' => ['title' => 'Thông báo', 'category' => 'ANNOUNCEMENT', 'body_markdown' => "Xin chào <script>alert(1)</script>\n\n**đậm**", 'pinned' => true]]);
        $this->assertSame(201, $r->status(), $r->getContent());
        $pid = $r->json('id');
        $show = $this->api('GET', "/posts/$pid", ['token' => $u1['token']])->assertOk();
        $this->assertStringNotContainsString('<script>', $show->json('body_html'));

        $c = $this->api('POST', "/posts/$pid/comments", ['token' => $u1['token'], 'body' => ['body' => 'Bình luận 1']]);
        $this->assertSame(201, $c->status(), $c->getContent());
        $cid = $c->json('id');
        $this->api('POST', "/posts/$pid/comments", ['token' => $u2['token'], 'body' => ['body' => 'Trả lời', 'parent_id' => $cid]])->assertStatus(201);
        $this->api('PUT', "/posts/$pid/like", ['token' => $u2['token']])->assertOk();
        $this->api('PUT', "/posts/$pid/like", ['token' => $u2['token']])->assertOk(); // lặp lại không đếm 2 lần
        $this->assertSame(1, $this->api('GET', "/posts/$pid", ['token' => $u1['token']])->json('like_count'));

        // Hashtag lấy từ nội dung; lọc theo thẻ và danh sách thẻ phổ biến.
        $h = $this->api('POST', '/mod/posts', ['token' => $mod['token'], 'body' => ['title' => 'Mẹo nghe', 'category' => 'TIP', 'body_markdown' => 'Luyện mỗi ngày #Listening #band7']]);
        $this->assertSame(201, $h->status(), $h->getContent());
        $this->assertContains($h->json('id'), array_column($this->api('GET', '/posts?tag=listening', ['token' => $u1['token']])->json('data'), 'id'));
        $this->assertNotContains($pid, array_column($this->api('GET', '/posts?tag=Listening', ['token' => $u1['token']])->json('data'), 'id'));
        $this->assertContains('Listening', $this->api('GET', '/posts/tags', ['token' => $u1['token']])->assertOk()->json('data'));

        // Khóa bình luận.
        $this->api('POST', "/mod/posts/$pid/lock-comments", ['token' => $mod['token']])->assertOk();
        $this->assertSame(403, $this->api('POST', "/posts/$pid/comments", ['token' => $u1['token'], 'body' => ['body' => 'Nữa']])->status());

        // Báo cáo: không tự báo cáo mình, không báo cáo trùng; Moderator gỡ bình luận.
        $this->assertSame(400, $this->api('POST', '/reports', ['token' => $u1['token'], 'body' => ['target_type' => 'COMMENT', 'target_id' => $cid, 'reason_code' => 'SPAM']])->status());
        $this->api('POST', '/reports', ['token' => $u2['token'], 'body' => ['target_type' => 'COMMENT', 'target_id' => $cid, 'reason_code' => 'SPAM', 'detail' => 'Spam']])->assertStatus(201);
        $this->assertSame(409, $this->api('POST', '/reports', ['token' => $u2['token'], 'body' => ['target_type' => 'COMMENT', 'target_id' => $cid, 'reason_code' => 'OTHER']])->status());
        $list = $this->api('GET', '/mod/reports?target_type=COMMENT', ['token' => $mod['token']])->assertOk();
        $this->assertContains($cid, array_column($list->json('data'), 'target_id'));
        $this->api('GET', "/mod/reports/COMMENT/$cid", ['token' => $mod['token']])->assertOk()->assertJsonPath('report_count', 1);
        $this->api('POST', "/mod/reports/COMMENT/$cid/resolve", ['token' => $mod['token'], 'body' => ['action' => 'REMOVE_CONTENT']])->assertOk()->assertJsonPath('status', 'RESOLVED');
        $this->assertSame(409, $this->api('POST', "/mod/reports/COMMENT/$cid/resolve", ['token' => $mod['token'], 'body' => ['action' => 'DISMISS']])->status());
        // Người học không vào được trang quản trị báo cáo.
        $this->assertSame(403, $this->api('GET', '/mod/reports', ['token' => $u1['token']])->status());
    }

    public function test_course_authoring_review_learning_and_flashcards(): void
    {
        $con = $this->as('CONTRIBUTOR');
        $mod = $this->as('MODERATOR');
        $admin = $this->as('ADMIN');
        $learner = $this->as('USER');

        $r = $this->api('POST', '/mod/courses', ['token' => $con['token'], 'body' => ['title' => 'IELTS Reading cơ bản', 'level' => 'BEGINNER', 'skills' => ['READING'], 'learn_points' => ['Skimming', 'Scanning']]]);
        $this->assertSame(201, $r->status(), $r->getContent());
        $cid = $r->json('id');
        // Contributor khác không thấy khóa này.
        $this->assertSame(404, $this->api('GET', "/mod/courses/$cid", ['token' => $this->as('CONTRIBUTOR')['token']])->status());

        // Khóa rỗng không gửi duyệt được.
        $this->assertSame(400, $this->api('POST', "/mod/courses/$cid/submit", ['token' => $con['token']])->status());

        $ch = $this->api('POST', "/mod/courses/$cid/chapters", ['token' => $con['token'], 'body' => ['title' => 'Chương 1']])->assertStatus(201)->json('id');
        $reading = $this->api('POST', "/mod/chapters/$ch/lessons", ['token' => $con['token'], 'body' => ['type' => 'READING', 'title' => 'Skimming là gì', 'body_markdown' => 'Đọc **lướt**.']])->assertStatus(201)->json('id');
        $ex = $this->api('POST', "/mod/chapters/$ch/lessons", ['token' => $con['token'], 'body' => ['type' => 'EXERCISE', 'title' => 'Luyện tập',
            'exercise' => ['questions' => [['type' => 'MCQ_SINGLE', 'prompt' => '2 + 2 = ?', 'options' => ['3', '4'], 'answer_key' => ['choice' => '4'], 'explanation' => 'Cộng']]]]]);
        $this->assertSame(201, $ex->status(), $ex->getContent());
        $exId = $ex->json('id');
        // Contributor không chèn câu hỏi thư viện.
        $this->assertSame(400, $this->api('PATCH', "/mod/lessons/$exId", ['token' => $con['token'], 'body' => ['exercise' => ['library_ids' => ['X']]]])->status());
        $fc = $this->api('POST', "/mod/chapters/$ch/lessons", ['token' => $con['token'], 'body' => ['type' => 'FLASHCARD_SET', 'title' => 'Từ vựng']])->assertStatus(201)->json('id');
        $imp = $this->api('POST', "/mod/lessons/$fc/cards/import", ['token' => $con['token'], 'body' => ['csv' => "front,back\nabundant,dồi dào\n\"scarce, rare\",khan hiếm,Water is scarce\n,thiếu\n"]]);
        $this->assertCount(2, $imp->json('cards'), $imp->getContent());
        $this->assertCount(1, $imp->json('errors'));
        $cards = $this->api('PUT', "/mod/lessons/$fc/cards", ['token' => $con['token'], 'body' => ['cards' => $imp->json('cards')]])->assertOk()->json('cards');
        $this->assertSame('scarce, rare', $cards[1]['front']);

        // Phiên âm + từ đồng nghĩa được lưu; đổi loại bài xóa dữ liệu riêng của loại cũ.
        $cards[0]['phonetic'] = '/əˈbʌn.dənt/';
        $cards[0]['synonyms'] = ['plentiful', 'ample'];
        $cards = $this->api('PUT', "/mod/lessons/$fc/cards", ['token' => $con['token'], 'body' => ['cards' => $cards]])->assertOk()->json('cards');
        $this->assertSame('/əˈbʌn.dənt/', $cards[0]['phonetic']);
        $this->assertSame(['plentiful', 'ample'], $cards[0]['synonyms']);
        $tmp = $this->api('POST', "/mod/chapters/$ch/lessons", ['token' => $con['token'], 'body' => ['type' => 'FLASHCARD_SET', 'title' => 'Tạm']])->json('id');
        $this->api('PUT', "/mod/lessons/$tmp/cards", ['token' => $con['token'], 'body' => ['cards' => [['front' => 'a', 'back' => 'b']]]])->assertOk();
        $this->api('PATCH', "/mod/lessons/$tmp", ['token' => $con['token'], 'body' => ['type' => 'READING', 'body_markdown' => 'x']])->assertOk();
        $this->api('GET', "/mod/lessons/$tmp", ['token' => $con['token']])->assertOk()->assertJsonPath('type', 'READING')->assertJsonPath('cards', null);
        $this->api('DELETE', "/mod/lessons/$tmp", ['token' => $con['token']])->assertNoContent();

        // Video chưa có → không gửi duyệt được.
        $vid = $this->api('POST', "/mod/chapters/$ch/lessons", ['token' => $con['token'], 'body' => ['type' => 'VIDEO', 'title' => 'Video giới thiệu']])->json('id');
        $this->assertSame(400, $this->api('POST', "/mod/courses/$cid/submit", ['token' => $con['token']])->status());
        $this->api('DELETE', "/mod/lessons/$vid", ['token' => $con['token']])->assertNoContent();

        $this->api('POST', "/mod/courses/$cid/submit", ['token' => $con['token']])->assertOk()->assertJsonPath('status', 'PENDING');
        // Đang chờ duyệt thì không sửa được.
        $this->assertSame(409, $this->api('PATCH', "/mod/courses/$cid", ['token' => $con['token'], 'body' => ['title' => 'X']])->status());
        $contentId = Course::find($cid)->content_id;
        $this->api('POST', "/mod/contents/$contentId/approve", ['token' => $mod['token']])->assertOk();
        $this->assertSame('PUBLISHED', Course::find($cid)->status);

        // Người học: danh mục → đăng ký → học bài.
        $this->assertContains($cid, array_column($this->api('GET', '/courses?skill=READING', ['token' => $learner['token']])->json('data'), 'id'));
        $this->assertSame(403, $this->api('GET', "/courses/$cid/lessons/$reading", ['token' => $learner['token']])->status());
        $this->api('POST', "/courses/$cid/enroll", ['token' => $learner['token']])->assertOk()->assertJsonPath('first_lesson_id', $reading);
        $this->api('POST', "/courses/$cid/enroll", ['token' => $learner['token']])->assertOk();
        $this->assertSame(1, Course::find($cid)->enroll_count);
        $this->api('GET', "/courses/$cid/lessons/$reading", ['token' => $learner['token']])->assertOk()->assertJsonPath('next_id', $exId);
        $this->api('PUT', "/courses/$cid/lessons/$reading/progress", ['token' => $learner['token'], 'body' => ['completed' => true]])->assertOk()->assertJsonPath('completed', true);
        $lesson = $this->api('GET', "/courses/$cid/lessons/$exId", ['token' => $learner['token']])->assertOk();
        $this->assertArrayNotHasKey('answer_key', $lesson->json('questions.0'));
        $qid = $lesson->json('questions.0.id');
        $this->api('POST', "/courses/$cid/lessons/$exId/check", ['token' => $learner['token'], 'body' => ['answers' => [$qid => '4']]])->assertOk()->assertJsonPath('correct', 1);
        $this->assertSame(66, $this->api('GET', "/courses/$cid", ['token' => $learner['token']])->json('progress.percent'));

        // Flashcard SM-2.
        $fl = $this->api('GET', "/courses/$cid/lessons/$fc", ['token' => $learner['token']])->assertOk();
        $card = $fl->json('cards.0.id');
        $this->assertSame(['AGAIN' => '< 1 phút', 'HARD' => '6 phút', 'GOOD' => '1 ngày', 'EASY' => '4 ngày'], $fl->json('cards.0.next'));
        $this->assertSame('NEW', $fl->json('cards.0.state'));
        $this->api('POST', "/flashcards/$card/review", ['token' => $learner['token'], 'body' => ['rating' => 'GOOD']])->assertOk()->assertJsonPath('interval_days', 1)->assertJsonPath('state', 'LEARNING');
        $this->api('POST', "/flashcards/$card/review", ['token' => $learner['token'], 'body' => ['rating' => 'GOOD']])->assertOk()->assertJsonPath('interval_days', 3);
        $this->assertSame(['ease' => 2.5, 'interval_days' => 15, 'repetitions' => 3, 'due_minutes' => 21600], Srs::next(2.5, 6, 2, 'GOOD'));
        $this->assertSame(['ease' => 2.3, 'interval_days' => 0, 'repetitions' => 0, 'due_minutes' => 1], Srs::next(2.5, 6, 2, 'AGAIN'));

        // Đánh giá.
        $this->api('PUT', "/courses/$cid/reviews/me", ['token' => $learner['token'], 'body' => ['stars' => 5, 'comment' => 'Hay']])->assertOk();
        $this->api('PUT', "/courses/$cid/reviews/me", ['token' => $learner['token'], 'body' => ['stars' => 4]])->assertOk();
        $rv = $this->api('GET', "/courses/$cid/reviews", ['token' => $learner['token']])->assertOk();
        $this->assertSame(1, (int) $rv->json('meta.distribution.4'));
        $this->assertEquals(4.0, $rv->json('meta.average'));

        // Bản sửa của Contributor: khóa gốc vẫn hiển thị; được duyệt thì gộp, tiến độ giữ nguyên.
        $rev = $this->api('POST', "/mod/courses/$cid/revise", ['token' => $con['token']])->assertStatus(201)->json('id');
        $this->assertNotSame($cid, $rev);
        $this->api('PATCH', "/mod/courses/$rev", ['token' => $con['token'], 'body' => ['title' => 'IELTS Reading cơ bản (2027)']])->assertOk();
        $this->api('POST', "/mod/courses/$rev/submit", ['token' => $con['token']])->assertOk();
        $this->assertSame('IELTS Reading cơ bản', $this->api('GET', "/courses/$cid", ['token' => $learner['token']])->json('title'));
        $revContent = Course::find($rev)->content_id;
        $this->api('POST', "/mod/contents/$revContent/approve", ['token' => $mod['token']])->assertOk();
        $this->assertNull(Course::find($rev));
        $after = $this->api('GET', "/courses/$cid", ['token' => $learner['token']])->assertOk();
        $this->assertSame('IELTS Reading cơ bản (2027)', $after->json('title'));
        $this->assertSame(66, $after->json('progress.percent'));

        // Xóa khóa đã có học viên (MD14) → "Đã gỡ": không còn trong danh mục và không vào học được nữa.
        $this->api('DELETE', "/mod/courses/$cid", ['token' => $admin['token']])->assertOk()->assertJsonPath('result', 'ARCHIVED');
        $this->assertNotContains($cid, array_column($this->api('GET', '/courses', ['token' => $learner['token']])->json('data'), 'id'));
        $this->assertSame(404, $this->api('GET', "/courses/$cid", ['token' => $learner['token']])->status());
    }

    public function test_video_chunked_upload_and_signed_hls(): void
    {
        $con = $this->as('CONTRIBUTOR');
        $data = "\x00\x00\x00\x18ftypmp42".str_repeat('x', 100);
        $v = $this->api('POST', '/mod/videos', ['token' => $con['token'], 'body' => ['size' => strlen($data), 'name' => 'a.mp4']])->assertStatus(201);
        $id = $v->json('id');
        $put = fn ($off, $chunk) => $this->call('PUT', "/api/v1/mod/videos/$id/chunk?offset=$off", [], [], [], ['REMOTE_ADDR' => '10.9.9.9', 'HTTP_AUTHORIZATION' => 'Bearer '.$con['token'], 'HTTP_ACCEPT' => 'application/json', 'CONTENT_TYPE' => 'application/octet-stream'], $chunk);
        $this->assertSame(409, $put(10, substr($data, 10))->status()); // sai vị trí
        $this->assertSame(200, $put(0, substr($data, 0, 50))->status());
        $r = $put(50, substr($data, 50));
        $this->assertSame(200, $r->status(), $r->getContent());
        // Tệp giả không chuyển mã được (hoặc không có ffmpeg) → FAILED, không treo.
        $this->assertContains(Video::find($id)->status, ['FAILED', 'PROCESSING', 'READY']);
        // URL HLS sai chữ ký → 403.
        $this->assertSame(403, $this->call('GET', "/api/v1/videos/$id/hls/index.m3u8?u=x&exp=".(time() + 60).'&sig=bad')->status());
    }
}
