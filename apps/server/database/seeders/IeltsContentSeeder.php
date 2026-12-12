<?php

namespace Database\Seeders;

use App\Models\Chapter;
use App\Models\Comment;
use App\Models\Content;
use App\Models\Course;
use App\Models\Exam;
use App\Models\ExamPart;
use App\Models\ExamSection;
use App\Models\Flashcard;
use App\Models\Lesson;
use App\Models\Post;
use App\Models\Question;
use App\Models\QuestionGroup;
use App\Models\Tag;
use App\Models\User;
use App\Services\Content\ContentService;
use App\Services\StorageService;
use App\Support\Crypto;
use App\Support\Time;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Symfony\Component\Console\Output\OutputInterface;

/**
 * Dữ liệu nội dung IELTS thực tế (KHÔNG phải đề Cambridge thật — đề tự soạn theo format IELTS).
 * Gồm: 10 khóa học có chương/bài học/bài tập/flashcard; 12 bài đăng diễn đàn; 6 đề thi
 * (Full Test 4 kỹ năng, 2 Reading, 1 Listening, 1 Writing, 1 Speaking).
 * Idempotent: id cố định theo key; phần con xóa-tạo lại. Bỏ qua bản ghi đã có dữ liệu người dùng
 * (enrollment/attempt) để không xóa lịch sử học.
 *
 * Audio Listening: đặt file .wav vào resources/ielts-audio/<ten>.wav rồi chạy lại lệnh;
 * thiếu file thì đề vẫn dùng được nhưng phần Nghe không có âm thanh.
 */
class IeltsContentSeeder extends Seeder
{
    private ?OutputInterface $io = null;

    /** @var array<string,User> */
    private array $users = [];

    private StorageService $storage;

    public function run($io = null): void
    {
        $this->io = $io;
        $this->storage = app(StorageService::class);
        $this->resolveUsers();
        $this->seedCourses();
        $this->seedForum();
        $this->seedExams();
    }

    // ───────────────────────── helpers ─────────────────────────

    private function id(string $key): string
    {
        return substr(hash('sha256', 'ielts4u-ielts:'.$key), 0, 26);
    }

    private function dt(CarbonImmutable $t): string
    {
        return $t->format('Y-m-d H:i:s.v');
    }

    private function j(mixed $v): string
    {
        return json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: 'null';
    }

    private function u(string $key): User
    {
        return $this->users[$key];
    }

    private function now(): CarbonImmutable
    {
        return Time::now();
    }

    /** Tìm user demo theo email; thiếu thì lấy user đầu tiên có vai trò; cuối cùng tạo tác giả dự phòng. */
    private function resolveUsers(): void
    {
        $want = [
            'author' => ['contributor@ielts4u.test', 'CONTRIBUTOR'],
            'learner' => ['learner@ielts4u.test', 'USER'],
            'friend' => ['friend@ielts4u.test', 'USER'],
            'requester' => ['requester@ielts4u.test', 'USER'],
            'moderator' => ['moderator@ielts4u.test', 'MODERATOR'],
            'admin' => ['admin@ielts4u.test', 'ADMIN'],
        ];
        foreach ($want as $key => [$email, $role]) {
            $u = User::query()->where('email', $email)->first()
                ?? User::query()->where('role', $role)->orderBy('created_at')->first();
            if (! $u) {
                $u = User::query()->orderBy('created_at')->first()
                    ?? User::create(['id' => Crypto::newId(), 'user_code' => 'D'.strtoupper(substr($key, 0, 1)).'NT01', 'email' => "ielts-{$key}@ielts4u.test",
                        'password_hash' => '', 'full_name' => 'IELTS4U '.ucfirst($key), 'display_name' => ucfirst($key), 'role' => $role === 'USER' ? 'CONTRIBUTOR' : $role,
                        'status' => 'ACTIVE', 'email_verified_at' => $this->now(), 'created_at' => $this->now(), 'updated_at' => $this->now()]);
            }
            $this->users[$key] = $u;
        }
    }

    /** Ảnh bìa đơn giản: nền màu + dải trắng + chữ Anh (dùng TTF nếu có, không thì chỉ màu). */
    private function cover(string $key, int $r, int $g, int $b, string $label1, string $label2 = ''): ?string
    {
        $path = resource_path("ielts-media/$key.png");
        if (! is_dir(dirname($path))) {
            mkdir(dirname($path), 0775, true);
        }
        if (! function_exists('imagecreatetruecolor')) {
            return null;
        }
        $im = imagecreatetruecolor(900, 560);
        $white = imagecolorallocate($im, 255, 255, 255);
        $dark = imagecolorallocate($im, 30, 30, 30);
        // gradient dọc đơn giản
        for ($y = 0; $y < 560; $y++) {
            $t = $y / 560;
            imagefilledrectangle($im, 0, $y, 899, $y, imagecolorallocate($im, max(0, min(255, (int) ($r - 45 * $t))), max(0, min(255, (int) ($g - 30 * $t))), max(0, min(255, (int) ($b - 25 * $t)))));
        }
        imagefilledrectangle($im, 0, 430, 899, 559, imagecolorallocate($im, 246, 241, 229));
        $font = 'C:/Windows/Fonts/arialbd.ttf';
        if (is_file($font)) {
            imagettftext($im, 84, 0, 60, 250, $white, $font, $label1);
            if ($label2 !== '') {
                imagettftext($im, 44, 0, 62, 320, $white, $font, $label2);
            }
            imagettftext($im, 34, 0, 62, 505, $dark, $font, 'IELTS4U');
        } else {
            imagestring($im, 5, 60, 240, $label1, $white);
            if ($label2 !== '') {
                imagestring($im, 4, 62, 300, $label2, $white);
            }
        }
        ob_start();
        imagepng($im);
        $buf = (string) ob_get_clean();
        imagedestroy($im);
        $storageKey = 'courses/ielts/'.$key.'.png';
        $this->storage->put($storageKey, $buf, 'image/png');

        return $storageKey;
    }

    // ───────────────────────── COURSES ─────────────────────────

    private function seedCourses(): void
    {
        $now = $this->now();
        $author = $this->u('author');
        $courses = $this->courseDefs();
        $made = 0;
        foreach ($courses as $i => $c) {
            $cid = $this->id('course:'.$c['key']);
            // Đã có người học đăng ký thì giữ nguyên, không ghi đè.
            if (Course::query()->where('id', $cid)->exists() && DB::table('enrollments')->where('course_id', $cid)->exists()) {
                $this->io?->writeln("  bỏ qua khóa đã có học viên: {$c['title']}");
                continue;
            }
            Course::query()->where('id', $cid)->delete();
            $coverKey = $this->cover('course-'.$c['key'], $c['color'][0], $c['color'][1], $c['color'][2], $c['badge'], $c['level'] === 'BEGINNER' ? 'Beginner' : ($c['level'] === 'INTERMEDIATE' ? 'Intermediate' : 'Advanced'));
            $course = Course::create([
                'id' => $cid, 'author_id' => $author->id, 'title' => $c['title'], 'short_description' => $c['short'],
                'description' => $c['desc'], 'learn_points' => $c['points'], 'level' => $c['level'], 'skills' => $c['skills'],
                'cover_key' => $coverKey, 'status' => 'PUBLISHED', 'published_at' => $now->subDays(20 - $i * 2),
                'enroll_count' => $c['enrolls'], 'rating_sum' => $c['rating_sum'], 'rating_count' => $c['rating_count'],
                'created_at' => $now->subDays(25 - $i), 'updated_at' => $now->subDays(3),
            ]);
            // Bản ghi Content đi kèm để thư viện nội dung nhất quán.
            $contentId = $this->id('content:course:'.$c['key']);
            Content::query()->where('id', $contentId)->delete();
            Content::create([
                'id' => $contentId, 'type' => 'COURSE', 'author_id' => $author->id, 'author_role' => $author->role,
                'title' => $c['title'], 'skills' => $c['skills'], 'description' => $c['short'], 'body' => $c['desc'],
                'attachment_upload_ids' => [], 'structured_content' => null, 'copyright_confirmed' => true,
                'status' => 'APPROVED', 'reviewed_by' => $this->u('admin')->id, 'reviewed_at' => $now->subDays(18 - $i),
                'course_id' => $cid, 'version' => 1, 'usage_count' => 0, 'created_at' => $now->subDays(25 - $i), 'updated_at' => $now->subDays(3),
            ]);
            $course->update(['content_id' => $contentId]);
            $this->seedCourseLessons($cid, $c['chapters'], $now);
            $made++;
        }
        $this->io?->writeln("  khóa học: $made");
    }

    private function seedCourseLessons(string $courseId, array $chapters, CarbonImmutable $now): void
    {
        $li = 0;
        foreach ($chapters as $co => $ch) {
            $chid = $this->id("chapter:$courseId:$co");
            Chapter::create(['id' => $chid, 'course_id' => $courseId, 'order' => $co + 1, 'title' => $ch['title']]);
            foreach ($ch['lessons'] as $lo => $l) {
                $li++;
                $lid = $this->id("lesson:$courseId:$li");
                $body = $l['body'] ?? null;
                Lesson::create([
                    'id' => $lid, 'chapter_id' => $chid, 'order' => $lo + 1, 'title' => $l['title'], 'type' => $l['type'],
                    'description' => $l['desc'] ?? null,
                    'body_markdown' => $l['type'] === 'READING' ? $body : null,
                    'body_html' => $l['type'] === 'READING' ? ContentService::markdown((string) $body) : null,
                    'reading_minutes' => $l['minutes'] ?? null,
                    'video_id' => null, 'subtitle_upload_id' => null, 'duration_seconds' => null,
                    'attachment_upload_ids' => [],
                    'exercise' => $l['type'] === 'EXERCISE' ? ['questions' => $l['questions'], 'library_ids' => []] : null,
                    'updated_at' => $now->subDays(2),
                ]);
                if ($l['type'] === 'FLASHCARD_SET') {
                    foreach ($l['cards'] as $ci => $card) {
                        Flashcard::create([
                            'id' => $this->id("card:$lid:$ci"), 'lesson_id' => $lid, 'order' => $ci + 1,
                            'front' => $card[0], 'phonetic' => $card[1] ?? null, 'back' => $card[2],
                            'example' => $card[3] ?? null, 'synonyms' => $card[4] ?? null, 'audio_upload_id' => null,
                        ]);
                    }
                }
            }
        }
    }

    /** Định nghĩa 10 khóa học. Mỗi khóa: 2 chương, mỗi chương 2 bài (Reading + Exercise/Flashcard). */
    private function courseDefs(): array
    {
        return [
            [
                'key' => 'foundation', 'title' => 'IELTS Foundation: Khởi đầu cho người mới', 'badge' => 'FOUNDATION',
                'short' => 'Làm quen cấu trúc đề IELTS và xây nền tảng 4 kỹ năng từ con số 0.',
                'desc' => "Khóa học dành cho người chưa từng thi IELTS:\n\n- Cấu trúc đề Academic & General Training.\n- Cách tính band và chiến lược làm bài từng phần.\n- Từ vựng và ngữ pháp nền tảng học thuật.",
                'points' => ['Hiểu rõ 4 kỹ năng và cách chấm điểm', 'Chiến lược cơ bản cho từng dạng bài', 'Bộ từ vựng IELTS thông dụng nhất'],
                'level' => 'BEGINNER', 'skills' => ['LISTENING', 'READING', 'WRITING', 'SPEAKING'], 'color' => [37, 99, 235],
                'enrolls' => 1284, 'rating_sum' => 5600, 'rating_count' => 1180,
                'chapters' => [
                    ['title' => 'Chương 1: Hiểu đề IELTS', 'lessons' => [
                        ['type' => 'READING', 'title' => 'Cấu trúc đề IELTS Academic là gì?', 'minutes' => 7, 'desc' => 'Tổng quan 4 kỹ năng và thứ tự làm bài.',
                            'body' => "## Cấu trúc đề IELTS Academic\n\nĐề IELTS gồm 4 kỹ năng thi liên tiếp trong khoảng 2 giờ 45 phút:\n\n- **Listening** (30 phút + 10 phút chuyển đáp án): 4 part, 40 câu.\n- **Reading** (60 phút): 3 passage học thuật, 40 câu.\n- **Writing** (60 phút): Task 1 (biểu đồ, 150 từ) + Task 2 (essay, 250 từ).\n- **Speaking** (11–14 phút): Part 1 phỏng vấn, Part 2 cue card, Part 3 thảo luận.\n\nMỗi kỹ năng chấm band riêng 0–9, sau đó lấy trung bình làm band tổng."],
                        ['type' => 'EXERCISE', 'title' => 'Kiểm tra nhanh: bạn đã hiểu cấu trúc đề?', 'desc' => '5 câu trắc nghiệm tổng quan.',
                            'questions' => [
                                ['id' => 'f1', 'type' => 'MCQ_SINGLE', 'prompt' => 'Phần Listening có bao nhiêu câu hỏi?', 'options' => ['30', '40', '50'], 'answer_key' => ['choice' => '40'], 'explanation' => 'Listening gồm 4 part × 10 câu = 40 câu.'],
                                ['id' => 'f2', 'type' => 'MCQ_SINGLE', 'prompt' => 'Writing Task 2 yêu cầu viết tối thiểu bao nhiêu từ?', 'options' => ['150', '200', '250'], 'answer_key' => ['choice' => '250'], 'explanation' => 'Task 2 yêu cầu ít nhất 250 từ trong 40 phút.'],
                                ['id' => 'f3', 'type' => 'MCQ_SINGLE', 'prompt' => 'Speaking Part 2 còn gọi là gì?', 'options' => ['Cue card', 'Interview', 'Discussion'], 'answer_key' => ['choice' => 'Cue card'], 'explanation' => 'Part 2 là phần nói theo thẻ gợi ý (cue card) trong 1–2 phút.'],
                                ['id' => 'f4', 'type' => 'TFNG', 'prompt' => 'Bạn có 10 phút để chuyển đáp án Listening sang phiếu trả lời.', 'answer_key' => ['choice' => 'TRUE'], 'explanation' => 'Đúng — 10 phút cuối chỉ dùng để điền đáp án.'],
                                ['id' => 'f5', 'type' => 'MCQ_SINGLE', 'prompt' => 'Band tổng được tính như thế nào?', 'options' => ['Trung bình 4 kỹ năng', 'Kỹ năng cao nhất', 'Chỉ tính Reading + Writing'], 'answer_key' => ['choice' => 'Trung bình 4 kỹ năng'], 'explanation' => 'Band tổng = trung bình band 4 kỹ năng, làm tròn theo quy tắc IELTS.'],
                            ]],
                    ]],
                    ['title' => 'Chương 2: Chiến lược từng kỹ năng', 'lessons' => [
                        ['type' => 'READING', 'title' => 'Nguyên tắc làm bài 4 kỹ năng', 'minutes' => 9, 'desc' => 'Quy trình chung trước – trong – sau mỗi phần thi.',
                            'body' => "## Quy trình làm bài\n\n**Trước giờ thi:**\n- Đọc kỹ hướng dẫn từng phần — nhiều bạn mất điểm vì không đọc kỹ.\n- Với Listening: đọc trước câu hỏi của Part sắp tới trong lúc audio chưa phát.\n\n**Trong giờ thi:**\n- Reading: không dành quá 20 phút/passage; True/False/Not Given luôn là dạng “bẫy” kinh điển.\n- Writing: dành 20 phút Task 1 + 40 phút Task 2; luôn viết đủ số từ tối thiểu.\n- Speaking: trả lời tự nhiên, không học thuộc lòng nguyên văn.\n\n**Sau giờ thi:**\n- Ghi lại lỗi sai và dạng câu hỏi hay gặp để ôn lại."],
                        ['type' => 'FLASHCARD_SET', 'title' => 'Từ vựng IELTS nền tảng', 'desc' => '10 từ xuất hiện thường xuyên trong mọi phần thi.',
                            'cards' => [
                                ['significant', '/sɪɡˈnɪf.ɪ.kənt/', '(adj.)', 'Đáng kể, quan trọng', 'There has been a significant increase in online sales.', ['considerable', 'notable']],
                                ['approximately', '/əˈprɒks.ɪ.mət.li/', '(adv.)', 'Khoảng, xấp xỉ', 'The journey takes approximately two hours.', ['about', 'roughly']],
                                ['various', '/ˈveə.ri.əs/', '(adj.)', 'Nhiều, đa dạng', 'Various factors influence the result.', ['several', 'diverse']],
                                ['estimate', '/ˈes.tɪ.meɪt/', '(v./n.)', 'Ước tính', 'We estimate the cost at $500.', ['approximate', 'calculate']],
                                ['trend', '/trend/', '(n.)', 'Xu hướng', 'The trend shows steady growth.', ['tendency', 'pattern']],
                                ['compare', '/kəmˈpeə/', '(v.)', 'So sánh', 'Compare the data in both charts.', ['contrast', 'examine']],
                                ['feature', '/ˈfiː.tʃə/', '(n.)', 'Đặc điểm', 'A key feature of the product.', ['characteristic', 'aspect']],
                                ['achieve', '/əˈtʃiːv/', '(v.)', 'Đạt được', 'Achieve a band score of 7.0.', ['attain', 'reach']],
                                ['improve', '/ɪmˈpruːv/', '(v.)', 'Cải thiện', 'Improve your vocabulary daily.', ['enhance', 'develop']],
                                ['experience', '/ɪkˈspɪə.ri.əns/', '(n./v.)', 'Kinh nghiệm, trải nghiệm', 'Gain work experience abroad.', ['background', 'undergo']],
                            ]],
                    ]],
                ],
            ],
            [
                'key' => 'beginner', 'title' => 'IELTS Beginner: Nền tảng 4 kỹ năng', 'badge' => 'BEGINNER',
                'short' => 'Xây nền tảng vững chắc: từ vựng học thuật, ngữ pháp và kỹ thuật làm bài cơ bản.',
                'desc' => "Khóa học cho người đã biết cấu trúc đề và muốn bắt đầu luyện nghiêm túc:\n\n- 600 từ vựng học thuật chia theo chủ đề.\n- Ngữ pháp trọng tâm: thì, câu phức, collocation.\n- Kỹ thuật skimming/scanning và nghe bắt ý.",
                'points' => ['600 Academic Word List theo chủ đề', 'Ngữ pháp IELTS hay gặp nhất', 'Kỹ thuật đọc & nghe hiệu quả'],
                'level' => 'BEGINNER', 'skills' => ['LISTENING', 'READING', 'WRITING', 'SPEAKING'], 'color' => [5, 150, 105],
                'enrolls' => 967, 'rating_sum' => 4100, 'rating_count' => 890,
                'chapters' => [
                    ['title' => 'Chương 1: Từ vựng & Ngữ pháp nền tảng', 'lessons' => [
                        ['type' => 'READING', 'title' => 'Cách học từ vựng học thuật hiệu quả', 'minutes' => 8, 'desc' => 'Học theo chủ đề, học cả cụm từ chứ không học lẻ từ.',
                            'body' => "## Nguyên tắc học từ vựng IELTS\n\n- **Học theo chủ đề**: environment, education, technology, health… — đề IELTS lặp lại chủ đề rất nhiều.\n- **Học cụm từ**: đừng học “significant” mà hãy học “significant increase”, “play a significant role”.\n- **Học kèm ví dụ**: mỗi từ nhớ 1 câu ví dụ học thuật.\n- **Ôn theo SRS**: flashcard ngắt quãng giúp ghi nhớ lâu.\n\nMỗi ngày 15–20 từ là con số hợp lý; quan trọng là ôn lại đúng lúc."],
                        ['type' => 'FLASHCARD_SET', 'title' => 'Từ vựng chủ đề Environment', 'desc' => 'Từ hay gặp trong Reading & Writing về môi trường.',
                            'cards' => [
                                ['sustainable', '/səˈsteɪ.nə.bəl/', '(adj.)', 'Bền vững', 'Sustainable development is a global priority.', ['renewable', 'eco-friendly']],
                                ['pollution', '/pəˈluː.ʃən/', '(n.)', 'Ô nhiễm', 'Air pollution affects public health.', ['contamination', 'waste']],
                                ['conservation', '/ˌkɒn.səˈveɪ.ʃən/', '(n.)', 'Bảo tồn', 'Wildlife conservation requires funding.', ['protection', 'preservation']],
                                ['emission', '/ɪˈmɪʃ.ən/', '(n.)', 'Khí thải', 'Carbon emissions must be reduced.', ['discharge', 'release']],
                                ['renewable', '/rɪˈnjuː.ə.bəl/', '(adj.)', 'Có thể tái tạo', 'Solar power is a renewable energy source.', ['sustainable', 'clean']],
                                ['deplete', '/dɪˈpliːt/', '(v.)', 'Cạn kiệt', 'Overfishing depletes marine resources.', ['exhaust', 'drain']],
                            ]],
                    ]],
                    ['title' => 'Chương 2: Kỹ năng nền', 'lessons' => [
                        ['type' => 'READING', 'title' => 'Skimming và Scanning: 2 kỹ năng đọc cốt lõi', 'minutes' => 9, 'desc' => 'Đọc lướt ý chính và đọc nhanh tìm thông tin cụ thể.',
                            'body' => "## Skimming vs Scanning\n\n- **Skimming**: đọc lướt 2–3 phút/passage để nắm ý chính, chủ đề, cấu trúc bài. Làm trước khi đọc câu hỏi chi tiết.\n- **Scanning**: chạy mắt tìm keyword (tên riêng, số liệu, năm, thuật ngữ) khi đã biết câu hỏi cần gì.\n\n**Mẹo thực hành:**\n1. Đọc câu hỏi trước rồi skimming passage.\n2. Gạch chân keyword trong câu hỏi.\n3. Mỗi dạng câu hỏi có vị trí đáp án riêng — TFNG thường theo thứ tự bài, Matching Heading thì ngược lại."],
                        ['type' => 'EXERCISE', 'title' => 'Luyện nhận diện keyword trong câu hỏi', 'desc' => 'Bài tập ngắn mô phỏng dạng TFNG/Matching.',
                            'questions' => [
                                ['id' => 'b1', 'type' => 'MCQ_SINGLE', 'prompt' => 'Với câu hỏi TFNG, keyword quan trọng nhất thường là gì?', 'options' => ['Động từ chính và danh từ', 'Mạo từ', 'Liên từ'], 'answer_key' => ['choice' => 'Động từ chính và danh từ'], 'explanation' => 'Động từ và danh từ mang nghĩa cốt lõi; paraphrase thường xoay quanh chúng.'],
                                ['id' => 'b2', 'type' => 'MCQ_SINGLE', 'prompt' => 'Matching Heading nên đọc khi nào?', 'options' => ['Trước khi đọc passage', 'Sau khi đọc xong từng đoạn', 'Chỉ khi hết giờ'], 'answer_key' => ['choice' => 'Trước khi đọc passage'], 'explanation' => 'Đọc headings trước giúp nắm cấu trúc bài và tiết kiệm thời gian.'],
                                ['id' => 'b3', 'type' => 'TFNG', 'prompt' => 'NOT GIVEN nghĩa là bài đọc có đề cập nhưng không đủ thông tin để kết luận.', 'answer_key' => ['choice' => 'FALSE'], 'explanation' => 'NOT GIVEN = bài KHÔNG đề cập hoặc không đủ thông tin; nếu có thông tin trái ngược mới là FALSE.'],
                                ['id' => 'b4', 'type' => 'SENTENCE_COMPLETION', 'prompt' => 'Khi điền Sentence Completion, đáp án thường là ______ từ lấy nguyên văn từ bài.', 'word_limit' => 2, 'answer_key' => ['accept' => ['một', '1', 'one', 'hai', '2', 'two']], 'explanation' => 'Đáp án là từ/cụm từ chép lại từ passage, không được đổi dạng từ.'],
                            ]],
                    ]],
                ],
            ],
            [
                'key' => 'intermediate', 'title' => 'IELTS Intermediate: Lên band 6.5', 'badge' => 'INTERMEDIATE',
                'short' => 'Lộ trình 8 tuần từ band 5.5–6.0 lên 6.5: kỹ thuật nâng cao từng kỹ năng.',
                'desc' => "Khóa học trung cấp cho người đã có nền tảng:\n\n- Reading: xử lý 13 dạng câu hỏi học thuật.\n- Listening: bắt ý theo paraphrase, section-based notes.\n- Writing Task 2: essay 4 đoạn chuẩn band 6.5+.\n- Speaking: trả lời Part 3 có chiều sâu.",
                'points' => ['13 dạng câu hỏi Reading và cách xử lý', 'Bẫy paraphrase trong Listening', 'Công thức essay Writing Task 2', 'Trả lời Speaking Part 3 logic'],
                'level' => 'INTERMEDIATE', 'skills' => ['LISTENING', 'READING', 'WRITING', 'SPEAKING'], 'color' => [196, 127, 44],
                'enrolls' => 743, 'rating_sum' => 3400, 'rating_count' => 680,
                'chapters' => [
                    ['title' => 'Chương 1: Reading & Listening nâng cao', 'lessons' => [
                        ['type' => 'READING', 'title' => 'Matching Headings và Matching Information', 'minutes' => 10, 'desc' => 'Hai dạng “khó nhằn” nhất của Reading.',
                            'body' => "## Matching Headings\n\n- Mỗi heading chỉ dùng 1 lần (thường).\n- Đọc kỹ 2 câu đầu và câu cuối mỗi đoạn trước khi chọn.\n- Heading đúng phải bao trọn ý đoạn, không chỉ một chi tiết.\n\n## Matching Information\n\n- Tìm thông tin thuộc đoạn A–G nào; có thể 1 đoạn chứa nhiều đáp án.\n- Loại đáp án theo thứ tự xuất hiện trong bài để thu hẹp.\n- Chú ý từ khóa paraphrase: “caused by” ≈ “led to”, “declined” ≈ “fell”."],
                        ['type' => 'EXERCISE', 'title' => 'Phân tích paraphrase trong đề thật', 'desc' => 'Nhận diện cặp từ đồng nghĩa hay gặp.',
                            'questions' => [
                                ['id' => 'i1', 'type' => 'MCQ_SINGLE', 'prompt' => '“Led to” trong bài đọc thường paraphrase cho từ nào trong câu hỏi?', 'options' => ['resulted in', 'looked at', 'came from'], 'answer_key' => ['choice' => 'resulted in'], 'explanation' => 'Led to = resulted in = gây ra/dẫn đến.'],
                                ['id' => 'i2', 'type' => 'MCQ_SINGLE', 'prompt' => '“A significant number of” tương đương cụm nào?', 'options' => ['many', 'a few', 'none'], 'answer_key' => ['choice' => 'many'], 'explanation' => 'A significant number of ≈ many/a large number of.'],
                                ['id' => 'i3', 'type' => 'MCQ_SINGLE', 'prompt' => 'Khi Listening, đáp án Form Completion thường là gì?', 'options' => ['Từ loại khác trong câu hỏi', 'Danh từ/số/địa danh nghe được', 'Từ bất kỳ'], 'answer_key' => ['choice' => 'Danh từ/số/địa danh nghe được'], 'explanation' => 'Form completion gần như luôn là thông tin cụ thể: tên, số, địa chỉ.'],
                            ]],
                    ]],
                    ['title' => 'Chương 2: Writing & Speaking', 'lessons' => [
                        ['type' => 'READING', 'title' => 'Công thức essay Writing Task 2 band 6.5+', 'minutes' => 12, 'desc' => 'Mở bài – 2 luận điểm – ví dụ – kết bài.',
                            'body' => "## Khung essay 4 đoạn (250+ từ)\n\n1. **Introduction**: paraphrase đề + câu thesis nêu quan điểm.\n2. **Body 1**: luận điểm chính + giải thích + ví dụ cụ thể.\n3. **Body 2**: luận điểm phụ (hoặc mặt trái của vấn đề) + giải thích + ví dụ.\n4. **Conclusion**: tóm tắt ý, trả lời lại câu hỏi.\n\n**Cụm từ nâng band:**\n- Mở bài: “It is widely believed that…”, “There is growing concern about…”\n- Liệt kê: “Firstly… Furthermore… In addition…”\n- Nhượng bộ: “Admittedly,… However,…”\n- Kết: “In conclusion,…” / “Taking everything into account,…”"],
                        ['type' => 'FLASHCARD_SET', 'title' => 'Cụm từ essay band 6.5+', 'desc' => 'Linking words và cụm diễn đạt học thuật.',
                            'cards' => [
                                ['on the one hand', null, '(idiom) Một mặt…', 'On the one hand, cities offer jobs; on the other, they are crowded.', ['firstly', 'for one thing']],
                                ['it is argued that', null, '(phrase) Người ta cho rằng', 'It is argued that homework improves retention.', ['it is believed', 'some claim']],
                                ['a double-edged sword', null, '(idiom) Con dao hai lưỡi — vừa lợi vừa hại', 'Technology is a double-edged sword.', ['a mixed blessing', 'has pros and cons']],
                                ['in contrast', null, '(linker) Ngược lại, trái ngược', 'In contrast, rural areas are quieter.', ['conversely', 'on the contrary']],
                                ['take into account', null, '(phrasal v.) Xem xét, tính đến', 'We must take costs into account.', ['consider', 'factor in']],
                                ['far-reaching', '/ˌfɑːˈriː.tʃɪŋ/', '(adj.)', 'Có ảnh hưởng sâu rộng', 'Far-reaching consequences of climate change.', ['widespread', 'significant']],
                            ]],
                    ]],
                ],
            ],
            [
                'key' => 'advanced', 'title' => 'IELTS Advanced: Chinh phục band 7.0+', 'badge' => 'ADVANCED',
                'short' => 'Kỹ thuật band 7+: phân tích sâu đề, lỗi sai chí mạng và chiến thuật điểm cao.',
                'desc' => "Khóa học nâng cao cho mục tiêu 7.0–8.0:\n\n- Phân tích lỗi khiến band Writing dậm chân ở 6.5.\n- Reading: xử lý passage học thuật phức tạp, ý kiến trái chiều.\n- Speaking: idiom tự nhiên, phát triển câu trả lời.\n- Listening: section khó, accent đa dạng.",
                'points' => ['Chẩn đoán lỗi Writing band 6.5', 'Chiến thuật Reading passage khó', 'Speaking tự nhiên như native', 'Từ vựng band 8 học thuật'],
                'level' => 'ADVANCED', 'skills' => ['LISTENING', 'READING', 'WRITING', 'SPEAKING'], 'color' => [8, 145, 178],
                'enrolls' => 512, 'rating_sum' => 2600, 'rating_count' => 520,
                'chapters' => [
                    ['title' => 'Chương 1: Writing band 7+', 'lessons' => [
                        ['type' => 'READING', 'title' => 'Vì sao bài Writing của bạn mãi 6.5?', 'minutes' => 11, 'desc' => '4 lỗi chí mạng theo tiêu chí chấm của giám khảo.',
                            'body' => "## Tiêu chí chấm Writing (25% mỗi tiêu chí)\n\n1. **Task Achievement/Response**: trả lời đúng trọng tâm, đủ ý, đủ số từ.\n2. **Coherence & Cohesion**: đoạn văn logic, liên kết mượt, không lặp cấu trúc.\n3. **Lexical Resource**: từ vựng đa dạng, collocation chuẩn, ít lỗi chính tả.\n4. **Grammatical Range & Accuracy**: câu phức đa dạng, ít lỗi ngữ pháp.\n\n**Lỗi khiến band dậm ở 6.5:**\n- Trả lời lệch trọng tâm (Task Response yếu).\n- Lặp “Firstly/Secondly” máy móc, thiếu đa dạng liên kết.\n- Lạm dụng từ “very/really” thay vì từ mạnh.\n- Câu đơn ngắn, ít mệnh đề quan hệ/danh động từ."],
                        ['type' => 'EXERCISE', 'title' => 'Chẩn đoán lỗi ngữ pháp band 6.5', 'desc' => 'Sửa các câu sai phổ biến.',
                            'questions' => [
                                ['id' => 'a1', 'type' => 'MCQ_SINGLE', 'prompt' => 'Câu nào đúng ngữ pháp?', 'options' => ['The number of people are increasing.', 'The number of people is increasing.', 'The numbers of people is increasing.'], 'answer_key' => ['choice' => 'The number of people is increasing.'], 'explanation' => '“The number of + N số ít” → động từ số ít (is).'],
                                ['id' => 'a2', 'type' => 'MCQ_SINGLE', 'prompt' => 'Câu nào dùng đúng collocation?', 'options' => ['make a research', 'conduct research', 'do a research'], 'answer_key' => ['choice' => 'conduct research'], 'explanation' => 'Collocation chuẩn: conduct/carry out research (không dùng “do a research”).'],
                                ['id' => 'a3', 'type' => 'MCQ_SINGLE', 'prompt' => 'Để nâng Lexical Resource, nên tránh điều gì?', 'options' => ['Dùng từ phức tạp sai nghĩa', 'Viết đủ số từ', 'Trả lời đúng đề'], 'answer_key' => ['choice' => 'Dùng từ phức tạp sai nghĩa'], 'explanation' => 'Từ khó dùng sai còn hại hơn từ đơn giản dùng đúng.'],
                            ]],
                    ]],
                    ['title' => 'Chương 2: Reading & Speaking nâng cao', 'lessons' => [
                        ['type' => 'READING', 'title' => 'Đọc passage học thuật “khó”: tư duy phản biện', 'minutes' => 10, 'desc' => 'Xử lý bài có quan điểm trái chiều và thuật ngữ chuyên ngành.',
                            'body' => "## Kỹ thuật đọc nâng cao\n\n- **Đọc câu hỏi kỹ sắc thái**: “All”, “Most”, “Some”, “Rarely” quyết định TRUE/FALSE.\n- **Cảnh giác với NOT GIVEN**: nhiều câu bẫy dùng từ “may/might/could” trong bài.\n- **Tóm tắt từng đoạn 5 giây** sau khi đọc để định vị nhanh.\n- **Thuật ngữ chuyên ngành**: đoán nghĩa từ ngữ cảnh, đừng tra từ điển giữa giờ thi.\n\n**Drill:** chọn 1 passage/tuần, bấm giờ 20 phút, chấm điểm và phân tích 5 câu sai kỹ."],
                        ['type' => 'FLASHCARD_SET', 'title' => 'Từ vựng học thuật band 8', 'desc' => 'Từ trang trọng dùng trong Writing Task 2 & Speaking Part 3.',
                            'cards' => [
                                ['predominantly', '/prɪˈdɒm.ɪ.nənt.li/', '(adv.)', 'Chủ yếu, phần lớn', 'The workforce is predominantly urban.', ['mainly', 'largely']],
                                ['inevitable', '/ɪnˈev.ɪ.tə.bəl/', '(adj.)', 'Không thể tránh khỏi', 'Change is inevitable.', ['unavoidable', 'certain']],
                                ['exacerbate', '/ɪɡˈzæs.ə.beɪt/', '(v.)', 'Làm trầm trọng thêm', 'Pollution exacerbates health problems.', ['worsen', 'aggravate']],
                                ['nuanced', '/ˈnjuː.ɑːnst/', '(adj.)', 'Tinh tế, có sắc thái', 'A nuanced understanding of the issue.', ['subtle', 'sophisticated']],
                                ['paradigm', '/ˈpær.ə.daɪm/', '(n.)', 'Mô hình, khuôn mẫu', 'A shift in the economic paradigm.', ['framework', 'model']],
                                ['scrutiny', '/ˈskruː.tɪ.ni/', '(n.)', 'Sự xem xét kỹ', 'The policy faces public scrutiny.', ['examination', 'inspection']],
                            ]],
                    ]],
                ],
            ],
            [
                'key' => 'listening', 'title' => 'IELTS Listening: 4 Part & Mẹo bắt ý', 'badge' => 'LISTENING',
                'short' => 'Luyện nghe theo từng part: form, bản đồ, thảo luận nhóm và bài giảng học thuật.',
                'desc' => "Khóa học chuyên sâu Listening:\n\n- Part 1–2: bắt thông tin cá nhân, địa điểm, giá cả.\n- Part 3–4: thảo luận nhóm & bài giảng — trọng tâm paraphrase.\n- Mẹo nghe accent Anh – Mỹ – Úc và số/địa danh.\n- Luyện dictation và shadowing.",
                'points' => ['Chiến thuật từng part Listening', 'Bắt paraphrase & distractor', 'Dictation & shadowing hằng ngày', 'Xử lý accent đa dạng'],
                'level' => 'INTERMEDIATE', 'skills' => ['LISTENING'], 'color' => [8, 145, 178],
                'enrolls' => 689, 'rating_sum' => 3100, 'rating_count' => 620,
                'chapters' => [
                    ['title' => 'Chương 1: Part 1 & 2 — Bắt thông tin', 'lessons' => [
                        ['type' => 'READING', 'title' => 'Part 1: Form & Note completion', 'minutes' => 9, 'desc' => 'Điền thông tin cá nhân — dạng dễ ăn điểm nhất.',
                            'body' => "## Part 1 Listening\n\n- Nghe hội thoại đặt dịch vụ (khách sạn, phòng khám, đăng ký câu lạc bộ).\n- Dạng câu hỏi: Form Completion, Note Completion, Table Completion — đáp án gần như luôn là **danh từ, số, địa danh, tên riêng**.\n- **Mẹo:** đọc trước form trong lúc audio chưa phát; đoán loại từ cần điền (danh từ/số/ngày).\n- Cẩn thận bẫy: người nói sửa lại thông tin ngay sau đó (“actually, it’s Thursday, not Tuesday”).\n\n**Drill:** nghe Part 1 mỗi ngày 1 bài, chép chính xác cả số điện thoại, mã số, địa chỉ."],
                        ['type' => 'EXERCISE', 'title' => 'Bẫy distractor trong Part 1–2', 'desc' => 'Nhận diện thông tin “bị sửa” trong hội thoại.',
                            'questions' => [
                                ['id' => 'l1', 'type' => 'MCQ_SINGLE', 'prompt' => 'Trong hội thoại, người nói nói “I’d like a table for two at seven” rồi sau đó “actually, make it eight”. Đáp án đúng cho giờ hẹn là?', 'options' => ['7 giờ', '8 giờ', 'Cả hai'], 'answer_key' => ['choice' => '8 giờ'], 'explanation' => 'Thông tin sửa đổi sau (“actually”) mới là đáp án đúng.'],
                                ['id' => 'l2', 'type' => 'MCQ_SINGLE', 'prompt' => 'Part 2 thường yêu cầu thí sinh làm gì?', 'options' => ['Điền form cá nhân', 'Nghe bản đồ/hướng dẫn địa điểm hoặc chọn đáp án MCQ', 'Viết bài luận'], 'answer_key' => ['choice' => 'Nghe bản đồ/hướng dẫn địa điểm hoặc chọn đáp án MCQ'], 'explanation' => 'Part 2 là hướng dẫn địa điểm/monologue — hay gặp dạng map labelling và MCQ.'],
                                ['id' => 'l3', 'type' => 'MCQ_SINGLE', 'prompt' => 'Số điện thoại và mã đặt chỗ nên nghe như thế nào?', 'options' => ['Nghe từng số rời', 'Nghe cả cụm, ghi theo nhóm 2–3 số', 'Bỏ qua vì khó'], 'answer_key' => ['choice' => 'Nghe cả cụm, ghi theo nhóm 2–3 số'], 'explanation' => 'Ghi theo cụm giúp tránh sai thứ tự và bắt được số lặp.'],
                            ]],
                    ]],
                    ['title' => 'Chương 2: Part 3 & 4 — Học thuật', 'lessons' => [
                        ['type' => 'READING', 'title' => 'Part 3: Thảo luận nhóm — bẫy paraphrase', 'minutes' => 10, 'desc' => 'Dạng khó nhất: hai người nói tranh luận, đáp án là paraphrase.',
                            'body' => "## Part 3 Listening\n\n- Hai sinh viên/nhân viên thảo luận về bài tập/báo cáo với giảng viên.\n- Đáp án KHÔNG xuất hiện nguyên văn — luôn là paraphrase.\n- Câu hỏi dạng: multiple choice, matching, chọn 2/3 đáp án.\n- **Mẹo:** trong lúc nghe intro, xác định ai nói gì; chú ý từ phủ định (“not really”, “I don’t think so”) vì nó đảo nghĩa đáp án.\n\n## Part 4 Listening\n\n- Bài giảng/monologue học thuật — giống Reading nhưng bằng tai.\n- Tập trung note ý chính từng đoạn; câu hỏi theo thứ tự bài."],
                        ['type' => 'FLASHCARD_SET', 'title' => 'Từ vựng & cụm nghe hay gặp', 'desc' => 'Từ hay xuất hiện trong hội thoại Part 3.',
                            'cards' => [
                                ['deadline', '/ˈded.laɪn/', '(n.)', 'Hạn chót', 'The deadline for the essay is Friday.', ['due date', 'cutoff']],
                                ['feedback', '/ˈfiːd.bæk/', '(n.)', 'Phản hồi', 'The tutor gave useful feedback.', ['comments', 'response']],
                                ['outline', '/ˈaʊt.laɪn/', '(n./v.)', 'Dàn ý', 'She outlined the main arguments.', ['summary', 'structure']],
                                ['reference', '/ˈref.ər.əns/', '(n.)', 'Tài liệu tham khảo', 'Check the reference list carefully.', ['citation', 'source']],
                                ['discuss', '/dɪˈskʌs/', '(v.)', 'Thảo luận', 'Let’s discuss the findings.', ['debate', 'talk over']],
                                ['submit', '/səbˈmɪt/', '(v.)', 'Nộp bài', 'Submit your report by email.', ['hand in', 'turn in']],
                            ]],
                    ]],
                ],
            ],
            [
                'key' => 'reading', 'title' => 'IELTS Reading: Chiến lược 3 Passage', 'badge' => 'READING',
                'short' => 'Thành thạo 13 dạng câu hỏi, đọc nhanh học thuật và quản lý 60 phút hiệu quả.',
                'desc' => "Khóa học chuyên sâu Reading:\n\n- 13 dạng câu hỏi: TFNG, YNNG, MCQ, Matching, Completion…\n- Đọc 3 passage trong 60 phút không áp lực.\n- Xử lý passage khó: lịch sử, khoa học, kinh tế.\n- Luyện paraphrase và từ vựng học thuật.",
                'points' => ['Quy trình 20 phút/passage', 'Bẫy True/False/Not Given', 'Matching Headings & Information', 'Sentence & Summary Completion'],
                'level' => 'INTERMEDIATE', 'skills' => ['READING'], 'color' => [5, 150, 105],
                'enrolls' => 812, 'rating_sum' => 3600, 'rating_count' => 700,
                'chapters' => [
                    ['title' => 'Chương 1: Dạng câu hỏi cơ bản', 'lessons' => [
                        ['type' => 'READING', 'title' => 'True / False / Not Given: dạng bẫy nhất', 'minutes' => 11, 'desc' => 'Quy tắc vàng và các bẫy kinh điển.',
                            'body' => "## True / False / Not Given\n\n- **TRUE**: bài đọc xác nhận thông tin trong câu.\n- **FALSE**: bài đọc nói ngược lại thông tin.\n- **NOT GIVEN**: bài đọc không đề cập hoặc không đủ thông tin để kết luận.\n\n**Bẫy thường gặp:**\n1. Câu có “may/might/could” trong bài → thường NOT GIVEN.\n2. Thông tin “đúng một phần” → cẩn thận, có thể FALSE.\n3. Từ “all/most/some/never/always” trong câu hỏi — đối chiếu kỹ mức độ trong bài.\n4. Paraphrase: câu hỏi dùng từ khác bài đọc — phải hiểu nghĩa, không so từ.\n\n**Mẹo:** làm TFNG theo thứ tự xuất hiện trong passage."],
                        ['type' => 'EXERCISE', 'title' => 'Luyện TFNG với đoạn văn mẫu', 'desc' => '6 câu TFNG trên đoạn văn ngắn.',
                            'questions' => [
                                ['id' => 'r1', 'type' => 'TFNG', 'prompt' => 'Đoạn văn: “Urban gardens first appeared in European cities during the 18th century.” → Câu hỏi: Urban gardening has existed for over 200 years.', 'answer_key' => ['choice' => 'TRUE'], 'explanation' => '18th century = hơn 200 năm trước → TRUE.'],
                                ['id' => 'r2', 'type' => 'TFNG', 'prompt' => 'Đoạn văn: “Most gardens are maintained by volunteers.” → Câu hỏi: All urban gardens are run by volunteers.', 'answer_key' => ['choice' => 'FALSE'], 'explanation' => '“Most” ≠ “All” — bài không nói tất cả → FALSE.'],
                                ['id' => 'r3', 'type' => 'TFNG', 'prompt' => 'Đoạn văn: “Researchers measured temperature changes.” → Câu hỏi: The study focused on soil quality.', 'answer_key' => ['choice' => 'NOT GIVEN'], 'explanation' => 'Bài chỉ nói đo nhiệt độ, không đề cập đất → NOT GIVEN.'],
                            ]],
                    ]],
                    ['title' => 'Chương 2: Dạng nâng cao & quản lý thời gian', 'lessons' => [
                        ['type' => 'READING', 'title' => 'Matching Headings và Sentence Completion', 'minutes' => 10, 'desc' => 'Hai dạng quyết định band 7.',
                            'body' => "## Matching Headings\n\n- Đọc 2 câu đầu + câu cuối mỗi đoạn.\n- Heading đúng phải diễn đạt Ý CHÍNH cả đoạn, không chỉ một chi tiết.\n- Có heading thừa — đừng cố dùng hết.\n\n## Sentence Completion\n\n- Đáp án là từ/cụm từ NGUYÊN VĂN từ bài (không đổi dạng từ).\n- Chú ý word limit: “NO MORE THAN TWO WORDS” → tối đa 2 từ.\n- Grammar phải khớp: nếu chỗ trống cần danh từ số nhiều thì đáp án phải số nhiều.\n\n**Quản lý 60 phút:** 20 phút/passage; nếu câu nào khó quá 90 giây → đánh dấu làm sau, quay lại nếu còn giờ."],
                        ['type' => 'FLASHCARD_SET', 'title' => 'Từ vựng Reading hay gặp', 'desc' => 'Từ học thuật lặp lại trong passage.',
                            'cards' => [
                                ['phenomenon', '/fəˈnɒm.ɪ.nən/', '(n.)', 'Hiện tượng', 'A common phenomenon in cities.', ['occurrence', 'event']],
                                ['subsequently', '/ˈsʌb.sɪ.kwənt.li/', '(adv.)', 'Sau đó, tiếp theo', 'The policy was subsequently revised.', ['later', 'afterwards']],
                                ['controversial', '/ˌkɒn.trəˈvɜː.ʃəl/', '(adj.)', 'Gây tranh cãi', 'A controversial decision.', ['disputed', 'debated']],
                                ['diminish', '/dɪˈmɪn.ɪʃ/', '(v.)', 'Giảm dần', 'Rainforests are diminishing.', ['decrease', 'decline']],
                                ['advocate', '/ˈæd.və.keɪt/', '(v./n.)', 'Ủng hộ, người ủng hộ', 'Experts advocate early screening.', ['support', 'champion']],
                                ['inevitable', null, '(adj.)', 'Không tránh khỏi', 'Some risks are inevitable.', ['unavoidable', 'certain']],
                            ]],
                    ]],
                ],
            ],
            [
                'key' => 'writing-t1', 'title' => 'IELTS Writing Task 1: Biểu đồ & Quy trình', 'badge' => 'WRITING',
                'short' => 'Mô tả biểu đồ, bảng, quy trình và bản đồ đạt band 6.5+ trong 20 phút.',
                'desc' => "Khóa học chuyên Writing Task 1:\n\n- Line/Bar/Pie/Process/Map — cách đọc và mô tả từng loại.\n- Cấu trúc 4 đoạn chuẩn: intro → overview → details → conclusion ngắn.\n- Từ vựng so sánh & xu hướng (increase, fluctuate, plateau…).\n- Số từ: ít nhất 150, tối ưu ~170–190.",
                'points' => ['Overview là đoạn quan trọng nhất', 'Từ vựng xu hướng chính xác', 'Mô tả quy trình từng bước', 'Tránh lỗi số liệu & thì'],
                'level' => 'INTERMEDIATE', 'skills' => ['WRITING'], 'color' => [196, 127, 44],
                'enrolls' => 455, 'rating_sum' => 2000, 'rating_count' => 430,
                'chapters' => [
                    ['title' => 'Chương 1: Biểu đồ số liệu', 'lessons' => [
                        ['type' => 'READING', 'title' => 'Cấu trúc bài Task 1 band 6.5+', 'minutes' => 10, 'desc' => 'Overview + 2 đoạn chi tiết.',
                            'body' => "## Khung bài Task 1 (≥150 từ, 20 phút)\n\n1. **Introduction** (~20 từ): paraphrase đề — “The graph shows…” → “The chart illustrates…”.\n2. **Overview** (~35–45 từ): 2 xu hướng/chức năng CHÍNH của cả biểu đồ. Đây là đoạn giám khảo đọc kỹ nhất.\n3. **Detail 1** (~60 từ): số liệu/đoạn đầu, nhóm theo thời gian hoặc danh mục.\n4. **Detail 2** (~60 từ): phần còn lại, so sánh nổi bật.\n\n**Nguyên tắc:** không liệt kê mọi số; chọn số liệu tiêu biểu (cao nhất, thấp nhất, đỉnh, đáy). Dùng thì quá khứ cho dữ liệu đã xảy ra, hiện tại cho dữ liệu hiện tại."],
                        ['type' => 'EXERCISE', 'title' => 'Từ vựng xu hướng: chọn từ đúng', 'desc' => '5 câu về động từ/tính từ mô tả biểu đồ.',
                            'questions' => [
                                ['id' => 'w1', 'type' => 'MCQ_SINGLE', 'prompt' => 'Số liệu “tăng đột biến từ 10% lên 80%” nên dùng từ nào?', 'options' => ['rose sharply', 'rose slightly', 'remained stable'], 'answer_key' => ['choice' => 'rose sharply'], 'explanation' => 'Tăng mạnh/đột biến = rose sharply/surged.'],
                                ['id' => 'w2', 'type' => 'MCQ_SINGLE', 'prompt' => '“Ổn định ở mức 50” diễn đạt đúng là?', 'options' => ['fluctuated around 50', 'levelled off at 50', 'peaked at 50'], 'answer_key' => ['choice' => 'levelled off at 50'], 'explanation' => 'Level off = chững lại/ổn định sau giai đoạn biến động.'],
                                ['id' => 'w3', 'type' => 'MCQ_SINGLE', 'prompt' => 'Đoạn Overview nên chứa gì?', 'options' => ['Mọi con số trong biểu đồ', '2 đặc điểm chính của toàn bộ dữ liệu', 'Lời chào mở đầu'], 'answer_key' => ['choice' => '2 đặc điểm chính của toàn bộ dữ liệu'], 'explanation' => 'Overview tóm tắt ý chính, không liệt kê số liệu chi tiết.'],
                            ]],
                    ]],
                    ['title' => 'Chương 2: Quy trình & Bản đồ', 'lessons' => [
                        ['type' => 'READING', 'title' => 'Mô tả Process và Map', 'minutes' => 9, 'desc' => 'Hai dạng đặc thù: quy trình sản xuất và thay đổi địa điểm.',
                            'body' => "## Process\n\n- Dùng bị động: “The raw materials are mixed…”, “The mixture is heated…”.\n- Mô tả theo trình tự: First/Then/After that/Finally.\n- Overview nêu giai đoạn tổng quát (e.g. “production occurs in four main stages”).\n\n## Map/Plan\n\n- Dùng giới từ chỉ vị trí: to the north/south of, adjacent to, opposite, between…\n- Overview: tổng thể khu vực thay đổi thế nào (e.g. “the site was completely redesigned”).\n- Detail: mô tả từng thay đổi theo hướng Bắc → Nam hoặc theo đối tượng."],
                        ['type' => 'FLASHCARD_SET', 'title' => 'Từ vựng Task 1', 'desc' => 'Động từ & giới từ hay dùng.',
                            'cards' => [
                                ['account for', null, '(phrasal v.) Chiếm (tỷ lệ)', 'Women account for 60% of respondents.', ['make up', 'represent']],
                                ['in contrast', null, '(linker) Ngược lại', 'In contrast, car use declined.', ['conversely', 'by contrast']],
                                ['adjacent to', null, '(prep.) Liền kề với', 'The café is adjacent to the library.', ['next to', 'beside']],
                                ['proportion', '/prəˈpɔː.ʃən/', '(n.)', 'Tỷ lệ, phần', 'The proportion of elderly people rose.', ['percentage', 'share']],
                                ['overall', '/ˌəʊ.vəˈrɔːl/', '(adv.)', 'Nhìn chung', 'Overall, sales increased steadily.', ['generally', 'in general']],
                                ['be followed by', null, '(phrase) Được tiếp nối bởi', 'Heating is followed by cooling.', ['then', 'next comes']],
                            ]],
                    ]],
                ],
            ],
            [
                'key' => 'writing-t2', 'title' => 'IELTS Writing Task 2: Luận essay band 7+', 'badge' => 'WRITING',
                'short' => 'Essay 4 đoạn chuẩn band 7: lập luận chặt, ví dụ thuyết phục, ngôn ngữ học thuật.',
                'desc' => "Khóa học chuyên sâu Writing Task 2:\n\n- 5 dạng đề phổ biến: opinion, discussion, problem-solution, advantages-disadvantages, two-part question.\n- Công thức mở/kết bài paraphrase chuẩn.\n- Phát triển luận điểm + ví dụ cụ thể.\n- Từ vựng & ngữ pháp band 7.",
                'points' => ['Nhận diện 5 dạng đề Task 2', 'Paraphrase đề không lặp từ', 'Luận điểm + ví dụ thuyết phục', 'Cụm từ nâng band Lexical/Grammar'],
                'level' => 'ADVANCED', 'skills' => ['WRITING'], 'color' => [139, 92, 246],
                'enrolls' => 623, 'rating_sum' => 2900, 'rating_count' => 560,
                'chapters' => [
                    ['title' => 'Chương 1: Dạng đề & Khung essay', 'lessons' => [
                        ['type' => 'READING', 'title' => '5 dạng đề Task 2 và cách trả lời', 'minutes' => 12, 'desc' => 'Opinion, Discussion, Problem-Solution, Advantages, Two-part.',
                            'body' => "## 5 dạng đề Task 2\n\n1. **Opinion (Agree/Disagree)**: nêu rõ quan điểm, 2 luận điểm cùng hướng.\n2. **Discussion (Discuss both views)**: trình bày công bằng 2 phía rồi nêu ý kiến riêng.\n3. **Problem & Solution**: nêu vấn đề → giải pháp khả thi (và có thể nêu cách khác).\n4. **Advantages & Disadvantages**: liệt kê ưu/nhược rồi đánh giá tổng thể.\n5. **Two-part question**: trả lời ĐẦY ĐỦ cả 2 câu hỏi trong đề.\n\n**Nhận diện nhanh:** đọc kỹ từ khóa cuối đề (“Do you agree?”, “Discuss both…”, “What problems…”, “What are the advantages…”, “Why is this…? What solutions…?”)."],
                        ['type' => 'EXERCISE', 'title' => 'Paraphrase đề bài — bài tập thực hành', 'desc' => 'Viết lại câu hỏi mà không lặp từ.',
                            'questions' => [
                                ['id' => 't2a', 'type' => 'MCQ_SINGLE', 'prompt' => 'Đề: “Some people think that children should start school at a very early age. Others believe they should not start until they are older.” Câu paraphrase nào TỐT?', 'options' => ['Children should begin school when they are young.', 'The appropriate age for starting school is debated.', 'School is important for children.'], 'answer_key' => ['choice' => 'The appropriate age for starting school is debated.'], 'explanation' => 'Paraphrase tốt thay đổi cấu trúc và từ vựng nhưng giữ nguyên ý.'],
                                ['id' => 't2b', 'type' => 'MCQ_SINGLE', 'prompt' => 'Dạng đề “Discuss both views and give your opinion” cần cấu trúc nào?', 'options' => ['Chỉ nêu ý kiến cá nhân', 'Trình bày 2 phía công bằng + ý kiến riêng', 'Chỉ liệt kê ưu nhược'], 'answer_key' => ['choice' => 'Trình bày 2 phía công bằng + ý kiến riêng'], 'explanation' => 'Dạng Discussion yêu cầu discuss cả hai views trước khi nêu opinion.'],
                                ['id' => 't2c', 'type' => 'SENTENCE_COMPLETION', 'prompt' => 'Trong essay, câu thesis ở Introduction thường nêu ______ của người viết.', 'word_limit' => 2, 'answer_key' => ['accept' => ['quan điểm', 'ý kiến', 'opinion', 'view']], 'explanation' => 'Thesis = câu nêu lập trường/opinion của writer.'],
                            ]],
                    ]],
                    ['title' => 'Chương 2: Luận điểm & Ngôn ngữ band 7', 'lessons' => [
                        ['type' => 'READING', 'title' => 'Phát triển luận điểm và ví dụ thuyết phục', 'minutes' => 10, 'desc' => 'Mỗi body paragraph: ý chính + giải thích + ví dụ.',
                            'body' => "## Công thức 1 đoạn body (≈60–70 từ)\n\n1. **Topic sentence**: nêu luận điểm của đoạn.\n2. **Explanation**: giải thích tại sao luận điểm đúng (1–2 câu).\n3. **Example**: ví dụ cụ thể — có thể là ví dụ đời thường, nghiên cứu, hoặc “for instance…”.\n4. (Tuỳ) **Kết đoạn**: nối sang ý tiếp theo bằng liên kết.\n\n**Ví dụ cụ thể tạo band cao:**\n- Yếu: “Pollution is bad for health.”\n- Mạnh: “Air pollution in industrial cities has been linked to rising asthma rates; for example, a 2022 study in Hanoi found…”."],
                        ['type' => 'FLASHCARD_SET', 'title' => 'Từ vựng essay band 7+', 'desc' => 'Động từ & cụm trang trọng.',
                            'cards' => [
                                ['detrimental', '/ˌdet.rɪˈmen.təl/', '(adj.)', 'Có hại', 'Smoking is detrimental to health.', ['harmful', 'damaging']],
                                ['advocate', null, '(v.)', 'Ủng hộ mạnh mẽ', 'Many experts advocate free education.', ['support', 'champion']],
                                ['compelling', '/kəmˈpel.ɪŋ/', '(adj.)', 'Thuyết phục', 'A compelling argument for reform.', ['convincing', 'persuasive']],
                                ['inherent', '/ɪnˈhɪə.rənt/', '(adj.)', 'Vốn có, cố hữu', 'Risks are inherent in exploration.', ['intrinsic', 'built-in']],
                                ['mitigate', '/ˈmɪt.ɪ.ɡeɪt/', '(v.)', 'Giảm nhẹ', 'Planting trees mitigates pollution.', ['reduce', 'alleviate']],
                                ['paradoxically', '/ˌpær.əˈdɒk.sɪ.kəl.i/', '(adv.)', 'Nghịch lý thay', 'Paradoxically, wealthier nations pollute more per capita.', ['ironically', 'curiously']],
                            ]],
                    ]],
                ],
            ],
            [
                'key' => 'speaking', 'title' => 'IELTS Speaking: Part 1–2–3 tự tin', 'badge' => 'SPEAKING',
                'short' => 'Trả lời tự nhiên, phát triển ý và dùng ngôn ngữ band 7 không học thuộc.',
                'desc' => "Khóa học Speaking toàn diện:\n\n- Part 1: trả lời câu hỏi cá nhân trôi chảy.\n- Part 2: cue card 1 phút chuẩn bị + nói 2 phút có cấu trúc.\n- Part 3: thảo luận mở rộng, ý kiến và ví dụ.\n- Phát âm, intonation và từ nối tự nhiên.",
                'points' => ['Quy trình 1 phút chuẩn bị Part 2', 'Mở rộng câu trả lời Part 3', 'Từ nối & idiom tự nhiên', 'Luyện phát âm & ngữ điệu'],
                'level' => 'INTERMEDIATE', 'skills' => ['SPEAKING'], 'color' => [220, 38, 38],
                'enrolls' => 534, 'rating_sum' => 2400, 'rating_count' => 500,
                'chapters' => [
                    ['title' => 'Chương 1: Part 1 & 2', 'lessons' => [
                        ['type' => 'READING', 'title' => 'Part 1 & Part 2: trả lời thế nào cho tự nhiên', 'minutes' => 10, 'desc' => 'Câu trả lời 2–3 câu, không một từ.',
                            'body' => "## Part 1\n\n- Câu hỏi về bản thân: quê quán, công việc, sở thích, thói quen.\n- Trả lời **2–3 câu**: câu trực tiếp + giải thích/mở rộng nhẹ.\n- Tránh trả lời “Yes/No” hoặc một từ — giám khảo cần nghe bạn nói.\n\n## Part 2 (Cue Card)\n\n- 1 phút chuẩn bị: viết dàn ý 4 gạch đầu dòng vào giấy.\n- Nói **1–2 phút** theo cấu trúc: giới thiệu → chi tiết 3–4 ý → kết luận cảm xúc.\n- Đừng học thuộc — giám khảo nhận ra ngay; chỉ cần dàn ý ý.\n- Nếu hết ý trước 1 phút, thêm “for example…” hoặc “another thing is…”."],
                        ['type' => 'EXERCISE', 'title' => 'Mở rộng câu trả lời Part 1', 'desc' => 'Biến câu trả lời cụt thành câu đủ ý.',
                            'questions' => [
                                ['id' => 's1', 'type' => 'MCQ_SINGLE', 'prompt' => 'Câu hỏi: “Do you like reading?” Câu trả lời nào PHÙ HỢP nhất?', 'options' => ['Yes.', 'Yes, I do — I usually read novels before bed because it helps me relax.', 'Reading is books.'], 'answer_key' => ['choice' => 'Yes, I do — I usually read novels before bed because it helps me relax.'], 'explanation' => 'Trả lời đầy đủ: xác nhận + chi tiết/lý do.'],
                                ['id' => 's2', 'type' => 'MCQ_SINGLE', 'prompt' => 'Trong 1 phút chuẩn bị Part 2, nên viết gì vào giấy?', 'options' => ['Bài nói nguyên văn', 'Dàn ý 4 gạch đầu dòng theo cue card', 'Từ vựng khó'], 'answer_key' => ['choice' => 'Dàn ý 4 gạch đầu dòng theo cue card'], 'explanation' => 'Dàn ý giúp nói mạch lạc mà không bị “đứng hình”.'],
                                ['id' => 's3', 'type' => 'MCQ_SINGLE', 'prompt' => 'Khi hết ý trước 1 phút ở Part 2, nên làm gì?', 'options' => ['Dừng lại', 'Thêm ví dụ hoặc cảm xúc cá nhân', 'Nhắc lại từ đầu'], 'answer_key' => ['choice' => 'Thêm ví dụ hoặc cảm xúc cá nhân'], 'explanation' => 'Mở rộng bằng ví dụ/cảm xúc giúp đạt đủ thời lượng.'],
                            ]],
                    ]],
                    ['title' => 'Chương 2: Part 3 & Ngôn ngữ tự nhiên', 'lessons' => [
                        ['type' => 'READING', 'title' => 'Part 3: thảo luận mở rộng band 7+', 'minutes' => 11, 'desc' => 'Trả lời ý kiến + lý do + ví dụ.',
                            'body' => "## Part 3 Speaking\n\n- Câu hỏi trừu tượng hơn: “Why do you think…?”, “How has… changed?”, “Do you agree that…?”.\n- Công thức trả lời: **Ý kiến → Lý do → Ví dụ/cá nhân hóa**.\n- Dùng liên kết: “That’s a good question…”, “Well, it depends…”, “For instance…”.\n- Tránh trả lời cụt; nếu không chắc, nói “I haven’t thought about that much, but…” rồi đưa quan điểm chung.\n\n**Ngôn ngữ tự nhiên:** idiom vừa phải (once in a blue moon, it’s a no-brainer), discourse markers (you know, I mean) dùng tiết chế — tự nhiên nhưng không lạm dụng."],
                        ['type' => 'FLASHCARD_SET', 'title' => 'Cụm từ Speaking tự nhiên', 'desc' => 'Discourse markers & idiom hay dùng.',
                            'cards' => [
                                ['to be honest', null, '(phrase) Thành thật mà nói', 'To be honest, I’m not a big fan of mornings.', ['frankly', 'to tell the truth']],
                                ['it depends', null, '(phrase) Tùy trường hợp', 'It depends on the situation.', ['it varies', 'case by case']],
                                ['a blessing in disguise', null, '(idiom) Trong họa có phúc', 'Losing the job was a blessing in disguise.', ['a silver lining']],
                                ['on the whole', null, '(linker) Nhìn chung', 'On the whole, I enjoyed the course.', ['overall', 'generally']],
                                ['I’m not really into', null, '(colloquial) Không mấy hứng thú với', 'I’m not really into sports.', ['not fond of', 'not keen on']],
                                ['have a go at', null, '(phrasal v.) Thử làm gì', 'I had a go at public speaking.', ['try', 'attempt']],
                            ]],
                    ]],
                ],
            ],
            [
                'key' => 'vocab-grammar', 'title' => 'IELTS Vocabulary & Grammar: Học thuật mỗi ngày', 'badge' => 'VOCAB',
                'short' => 'Academic Word List theo chủ đề + ngữ pháp hay gặp nhất trong đề thi.',
                'desc' => "Khóa học nền tảng ngôn ngữ:\n\n- 600 từ Academic Word List chia 10 chủ đề.\n- Ngữ pháp trọng tâm: thì, câu phức, mệnh đề quan hệ.\n- Collocation và word family — cách học từ hiệu quả.\n- Lộ trình 15 phút/ngày.",
                'points' => ['Academic Word List theo chủ đề', 'Ngữ pháp hay gặp trong đề', 'Collocation & word family', 'Lộ trình học 15 phút/ngày'],
                'level' => 'BEGINNER', 'skills' => ['READING', 'WRITING', 'SPEAKING'], 'color' => [16, 185, 129],
                'enrolls' => 1102, 'rating_sum' => 4800, 'rating_count' => 950,
                'chapters' => [
                    ['title' => 'Chương 1: Academic Word List', 'lessons' => [
                        ['type' => 'READING', 'title' => 'Cách học Academic Word List hiệu quả', 'minutes' => 8, 'desc' => 'Word family, collocation và ôn tập ngắt quãng.',
                            'body' => "## Nguyên tắc học từ học thuật\n\n- **Word family**: học cả nhóm — analyse → analysis → analytical → analytically.\n- **Collocation**: “make a decision” chứ không phải “do a decision”.\n- **Context**: học từ trong câu ví dụ học thuật, không học từ đơn lẻ.\n- **SRS**: flashcard ngắt quãng — ôn đúng lúc sắp quên.\n\n**Lộ trình:** mỗi ngày 10–15 từ; 1 tuần ôn lại toàn bộ từ tuần trước. Sau 8 tuần bạn sẽ có ~600 từ nền tảng."],
                        ['type' => 'FLASHCARD_SET', 'title' => 'Từ vựng chủ đề Education', 'desc' => 'Từ hay gặp trong đề về giáo dục.',
                            'cards' => [
                                ['curriculum', '/kəˈrɪk.jə.ləm/', '(n.)', 'Chương trình học', 'The school revised its curriculum.', ['syllabus', 'program']],
                                ['literacy', '/ˈlɪt.ər.ə.si/', '(n.)', 'Khả năng đọc viết', 'Adult literacy rates are rising.', ['reading skills']],
                                ['tuition', '/tjuːˈɪʃ.ən/', '(n.)', 'Học phí', 'Tuition fees have increased.', ['fee', 'cost']],
                                ['compulsory', '/kəmˈpʌl.sər.i/', '(adj.)', 'Bắt buộc', 'Education is compulsory until 16.', ['mandatory', 'required']],
                                ['scholarship', '/ˈskɒl.ə.ʃɪp/', '(n.)', 'Học bổng', 'She won a scholarship to study abroad.', ['grant', 'award']],
                                ['literacy rate', null, '(n.)', 'Tỷ lệ biết chữ', 'The literacy rate improved.', ['reading rate']],
                            ]],
                    ]],
                    ['title' => 'Chương 2: Ngữ pháp trọng tâm', 'lessons' => [
                        ['type' => 'READING', 'title' => 'Ngữ pháp hay gặp nhất trong đề IELTS', 'minutes' => 10, 'desc' => 'Thì, câu phức, mệnh đề quan hệ, danh động từ.',
                            'body' => "## Ngữ pháp cần nắm cho IELTS\n\n- **Thì**: hiện tại hoàn thành cho kinh nghiệm/kết quả (“I have visited…”), quá khứ đơn cho sự kiện đã kết thúc.\n- **Mệnh đề quan hệ**: who/which/that/where — dùng để kết hợp câu trong Speaking & Writing.\n- **Danh động từ vs động từ nguyên mẫu**: “enjoy + V-ing”, “decide + to V”, “suggest + V-ing”.\n- **Câu phức**: kết hợp mệnh đề bằng although/while/because/despite + noun.\n- **So sánh**: comparative (taller) vs superlative (the tallest); “more + adj dài”, “-er + adj ngắn”.\n\n**Mẹo:** khi viết, cố ý dùng ít nhất 1 câu phức và 1 mệnh đề quan hệ mỗi đoạn."],
                        ['type' => 'EXERCISE', 'title' => 'Bài tập ngữ pháp trọng tâm', 'desc' => 'Sửa câu sai & chọn cấu trúc đúng.',
                            'questions' => [
                                ['id' => 'g1', 'type' => 'MCQ_SINGLE', 'prompt' => 'Câu nào đúng?', 'options' => ['I enjoy to read books.', 'I enjoy reading books.', 'I enjoy read books.'], 'answer_key' => ['choice' => 'I enjoy reading books.'], 'explanation' => 'enjoy + V-ing (danh động từ).'],
                                ['id' => 'g2', 'type' => 'MCQ_SINGLE', 'prompt' => 'Câu nào đúng?', 'options' => ['She suggested to go early.', 'She suggested going early.', 'She suggested go early.'], 'answer_key' => ['choice' => 'She suggested going early.'], 'explanation' => 'suggest + V-ing.'],
                                ['id' => 'g3', 'type' => 'MCQ_SINGLE', 'prompt' => '“Despite ______ hard, he passed the exam.” Chọn từ đúng.', 'options' => ['study', 'studying', 'to study'], 'answer_key' => ['choice' => 'studying'], 'explanation' => 'despite + V-ing/noun (giới từ + danh động từ).'],
                                ['id' => 'g4', 'type' => 'MCQ_SINGLE', 'prompt' => 'Chọn câu đúng:', 'options' => ['The more you practice, the better you become.', 'The more you practice, the good you become.', 'More you practice, the better you become.'], 'answer_key' => ['choice' => 'The more you practice, the better you become.'], 'explanation' => 'Cấu trúc so sánh kép: the + comparative…, the + comparative….'],
                            ]],
                    ]],
                ],
            ],
        ];
    }

    // ───────────────────────── FORUM ─────────────────────────

    private function seedForum(): void
    {
        $now = $this->now();
        $posts = $this->postDefs();
        $postIds = [];
        foreach ($posts as $i => $p) {
            $pid = $this->id('post:ielts:'.$i);
            $postIds[] = $pid;
            Post::query()->where('id', $pid)->delete();
            $author = $this->users[$p['author']];
            $body = $p['body'];
            Post::create([
                'id' => $pid, 'author_id' => $author->id, 'content_id' => null,
                'category' => $p['category'], 'title' => $p['title'], 'body_markdown' => $body,
                'body_html' => ContentService::markdown($body), 'cover_upload_id' => null,
                'status' => 'PUBLISHED', 'publish_at' => $now->subDays($p['days'])->subHours($i % 5),
                'pinned' => $p['pinned'] ?? false, 'comments_locked' => false,
                'like_count' => $p['likes'], 'comment_count' => 0, 'view_count' => $p['views'],
                'created_at' => $now->subDays($p['days']), 'updated_at' => $now->subDays(1),
            ]);
        }
        // Bình luận mẫu cho một số bài.
        $comments = $this->commentDefs($postIds);
        foreach ($comments as $c) {
            Comment::query()->where('id', $c['id'])->delete();
            Comment::create([
                'id' => $c['id'], 'post_id' => $postIds[$c['post']], 'author_id' => $this->users[$c['author']]->id,
                'parent_id' => $c['parent'] ? $this->id('comment:ielts:'.$c['parent']) : null,
                'body' => $c['body'], 'like_count' => $c['likes'] ?? 0, 'reply_count' => 0,
                'created_at' => $now->subDays($c['days'])->subHours(2),
            ]);
        }
        foreach ($comments as $c) {
            if ($c['parent']) {
                Comment::query()->where('id', $this->id('comment:ielts:'.$c['parent']))->increment('reply_count');
            }
        }
        foreach ($postIds as $pid) {
            Post::query()->where('id', $pid)->update(['comment_count' => Comment::query()->where('post_id', $pid)->count()]);
        }
        // Like mẫu.
        $likePairs = [
            ['learner', 0], ['friend', 0], ['requester', 0], ['moderator', 0], ['admin', 0],
            ['learner', 1], ['friend', 1], ['requester', 1], ['author', 2],
            ['learner', 3], ['friend', 3], ['requester', 3],
            ['learner', 4], ['friend', 4], ['requester', 4], ['admin', 4],
            ['learner', 5], ['friend', 5], ['requester', 5],
            ['learner', 6], ['friend', 6], ['requester', 6], ['admin', 6],
            ['learner', 7], ['friend', 7], ['requester', 7],
            ['learner', 8], ['friend', 8], ['requester', 8], ['moderator', 8],
            ['learner', 9], ['friend', 9], ['requester', 9], ['admin', 9],
            ['learner', 10], ['friend', 10], ['requester', 10],
            ['learner', 11], ['friend', 11], ['requester', 11], ['admin', 11], ['moderator', 11],
        ];
        foreach ($likePairs as [$uk, $pi]) {
            DB::table('likes')->updateOrInsert(['user_id' => $this->u($uk)->id, 'target_type' => 'POST', 'target_id' => $postIds[$pi]], ['created_at' => $this->dt($now->subDays(1))]);
        }
        Post::query()->whereIn('id', $postIds)->get()->each(function (Post $p) {
            $p->update(['like_count' => DB::table('likes')->where(['target_type' => 'POST', 'target_id' => $p->id])->count()]);
        });
        Comment::query()->whereIn('post_id', $postIds)->get()->each(function (Comment $c) {
            $c->update(['like_count' => DB::table('likes')->where(['target_type' => 'COMMENT', 'target_id' => $c->id])->count()]);
        });
        $this->io?->writeln('  diễn đàn: '.count($posts).' bài');
    }

    private function postDefs(): array
    {
        return [
            ['author' => 'author', 'category' => 'TIP', 'pinned' => true, 'days' => 1, 'views' => 342, 'likes' => 0, 'title' => 'Kinh nghiệm tự học IELTS từ band 5.5 lên 7.0 trong 8 tháng',
                'body' => "Mình chia sẻ lộ trình thực tế đã giúp mình lên band:\n\n- **Listening**: nghe 1 section mỗi ngày + dictation 15 phút. Không học từ mới, chỉ nghe đi nghe lại.\n- **Reading**: 1 passage/ngày bấm giờ 20 phút, phân tích kỹ câu sai — đặc biệt dạng TFNG.\n- **Writing**: viết 1 Task 2/tuần, nhờ người chấm hoặc dùng tiêu chí band để tự chấm.\n- **Speaking**: nói to trước gương 10 phút/ngày, thu âm lại để nghe lỗi phát âm.\n\nĐiểm mấu chốt: **ôn lại lỗi sai** quan trọng hơn làm thêm đề mới. #LộTrình #Band7"],
            ['author' => 'learner', 'category' => 'DISCUSSION', 'days' => 2, 'views' => 187, 'likes' => 0, 'title' => 'Mọi người cải thiện Listening như thế nào khi nghe không kịp?',
                'body' => "Mình thi thử hay bị Part 3–4 vì không kịp nghe. Đã thử nghe chậm (0.75x) nhưng lên thi vẫn lag. Mọi người có mẹo nào không? #Listening #Part34"],
            ['author' => 'friend', 'category' => 'DISCUSSION', 'days' => 3, 'views' => 156, 'likes' => 0, 'title' => 'Reading hay sai ở dạng Matching Headings — ai có cách xử lý?',
                'body' => "Dạng này mình toàn đoán sai. Đọc kỹ 2 câu đầu đoạn rồi vẫn chọn nhầm heading. Có mẹo nào để loại đáp án nhanh không mọi người? #Reading #MatchingHeadings"],
            ['author' => 'requester', 'category' => 'DISCUSSION', 'days' => 4, 'views' => 98, 'likes' => 0, 'title' => 'Hỏi: Writing Task 2 làm sao để đủ ý mà không lan man?',
                'body' => "Mình hay viết 2 body nhưng ý bị trùng nhau, giám khảo chấm coherence thấp. Cấu trúc đoạn chuẩn là gì vậy mọi người? #WritingTask2 #Essay"],
            ['author' => 'moderator', 'category' => 'TIP', 'days' => 5, 'views' => 265, 'likes' => 0, 'title' => '5 lỗi Writing Task 2 khiến bạn mãi ở band 6.0',
                'body' => "Tổng hợp lỗi phổ biến mình thấy trong bài chấm:\n\n1. **Trả lời lệch đề** — đọc không kỹ trọng tâm.\n2. **Body trùng ý** — 2 đoạn nói cùng một luận điểm.\n3. **Thiếu ví dụ** — chỉ nêu ý, không giải thích.\n4. **Từ nối máy móc** — lạm dụng “Firstly/Secondly”.\n5. **Số từ không đủ** — dưới 250 từ bị trừ điểm nặng.\n\nKiểm tra bài của bạn có mắc lỗi nào không nhé! #WritingTips"],
            ['author' => 'author', 'category' => 'DISCUSSION', 'days' => 6, 'views' => 134, 'likes' => 0, 'title' => 'Speaking Part 2: mình nói 2 phút nhưng giám khảo bảo thiếu ý — vì sao?',
                'body' => "Mình luyện cue card nhiều nhưng lúc thi cứ nói 1 phút là hết ý. Có cách nào luyện “kéo dài” bài nói tự nhiên không? #Speaking #Part2 #CueCard"],
            ['author' => 'learner', 'category' => 'NEWS', 'days' => 7, 'views' => 210, 'likes' => 0, 'title' => 'Từ vựng theo chủ đề Health & Medicine hay gặp trong Reading',
                'body' => "Tổng hợp 15 từ hay gặp: epidemic, vaccination, nutrition, chronic, symptom, remedy… Kèm ví dụ câu. Mọi người bổ sung thêm từ nào nữa không? #Vocabulary #Health"],
            ['author' => 'friend', 'category' => 'DISCUSSION', 'days' => 8, 'views' => 88, 'likes' => 0, 'title' => 'Ngữ pháp hay sai nhất trong bài viết của mình là gì?',
                'body' => "Mình hay nhầm thì hiện tại hoàn thành và quá khứ đơn, với cả cấu trúc “despite + V-ing”. Mọi người hay sai ngữ pháp nào nhất? Chia sẻ để cùng tránh nhé. #Grammar"],
            ['author' => 'requester', 'category' => 'DISCUSSION', 'days' => 9, 'views' => 143, 'likes' => 0, 'title' => 'Lộ trình 3 tháng đạt band 6.5 cho người mới — góp ý giúp mình',
                'body' => "Mình đang band 5.0, có 3 tháng thi. Mình định: tháng 1 nền tảng từ vựng+ngữ pháp, tháng 2 luyện đề từng kỹ năng, tháng 3 full test + ôn lỗi. Hợp lý không mọi người? #LộTrình #Band65"],
            ['author' => 'author', 'category' => 'TIP', 'days' => 10, 'views' => 178, 'likes' => 0, 'title' => 'Mẹo làm dạng Sentence Completion không bị mất điểm oan',
                'body' => "3 lỗi hay mất điểm:\n\n- Viết quá word limit (ví dụ giới hạn 2 từ mà viết 3).\n- Chép sai chính tả từ bài (danh từ riêng, số).\n- Điền dạng từ sai (cần danh từ nhưng điền động từ).\n\nKiểm tra kỹ trước khi chuyển sang câu tiếp theo nhé! #Reading #Tips"],
            ['author' => 'moderator', 'category' => 'NEWS', 'days' => 11, 'views' => 156, 'likes' => 0, 'title' => 'Cập nhật: thêm 6 đề thi thử mới vào thư viện',
                'body' => "IELTS4U vừa bổ sung bộ đề luyện tập: Full Test 4 kỹ năng, 2 Reading Practice, Listening Practice, Writing và Speaking Practice. Mời mọi người trải nghiệm và góp ý! #ThôngBáo #ĐềThi"],
            ['author' => 'learner', 'category' => 'DISCUSSION', 'days' => 12, 'views' => 121, 'likes' => 0, 'title' => 'Tài liệu tự học IELTS nào đáng dùng nhất hiện nay?',
                'body' => "Mình đang có Cambridge 18, IELTS Trainer và vài bộ trên mạng nhưng không biết ưu tiên cái nào. Mọi người hay dùng tài liệu gì hiệu quả? #TàiLiệu #TựHọc"],
        ];
    }

    private function commentDefs(array $postIds): array
    {
        return [
            ['id' => $this->id('comment:ielts:0'), 'post' => 0, 'author' => 'friend', 'parent' => null, 'body' => 'Bài chia sẻ rất chi tiết! Mình cũng đang áp dụng lộ trình tương tự và thấy hiệu quả rõ.', 'likes' => 4, 'days' => 1],
            ['id' => $this->id('comment:ielts:1'), 'post' => 0, 'author' => 'learner', 'parent' => 0, 'body' => 'Cho mình hỏi dictation bạn làm thế nào — chép cả bài hay chỉ câu khó?', 'likes' => 1, 'days' => 1],
            ['id' => $this->id('comment:ielts:2'), 'post' => 1, 'author' => 'author', 'parent' => null, 'body' => 'Mình khuyên luyện shadowing: nghe và nhắc lại ngay, không cần hiểu hết — giúp tai quen với tốc độ nói.', 'likes' => 6, 'days' => 1],
            ['id' => $this->id('comment:ielts:3'), 'post' => 1, 'author' => 'requester', 'parent' => 2, 'body' => 'Shadowing có cần transcript không bạn?', 'likes' => 0, 'days' => 1],
            ['id' => $this->id('comment:ielts:4'), 'post' => 2, 'author' => 'moderator', 'parent' => null, 'body' => 'Mẹo hay: đọc heading trước rồi loại dần — heading nào không khớp ý chính đoạn nào thì loại.', 'likes' => 3, 'days' => 2],
            ['id' => $this->id('comment:ielts:5'), 'post' => 3, 'author' => 'friend', 'parent' => null, 'body' => 'Mình bị y hệt — 2 body toàn trùng ý. Giờ mình viết dàn ý trước rồi mới viết.', 'likes' => 2, 'days' => 2],
            ['id' => $this->id('comment:ielts:6'), 'post' => 4, 'author' => 'author', 'parent' => null, 'body' => 'Bổ sung: Task Response chiếm 25% điểm — trả lời đúng trọng tâm quan trọng hơn dùng từ khó.', 'likes' => 5, 'days' => 3],
            ['id' => $this->id('comment:ielts:7'), 'post' => 5, 'author' => 'learner', 'parent' => null, 'body' => 'Mình cũng từng bị nói “thiếu ý” — hóa ra là nói quá nhanh nên giám khảo không kịp nghe hết. Nói chậm lại một chút giúp nhiều.', 'likes' => 7, 'days' => 3],
            ['id' => $this->id('comment:ielts:8'), 'post' => 8, 'author' => 'requester', 'parent' => null, 'body' => 'Lộ trình ổn đấy! Mình đang band 4.5, sẽ thử theo cách này.', 'likes' => 1, 'days' => 4],
            ['id' => $this->id('comment:ielts:9'), 'post' => 9, 'author' => 'friend', 'parent' => null, 'body' => 'Mẹo này cứu mình nhiều lần — word limit là cái bẫy kinh điển.', 'likes' => 3, 'days' => 5],
            ['id' => $this->id('comment:ielts:10'), 'post' => 11, 'author' => 'moderator', 'parent' => null, 'body' => 'Cambridge là kinh điển nhất cho format đề thật; IELTS Trainer tốt cho luyện thêm dạng câu hỏi.', 'likes' => 4, 'days' => 6],
        ];
    }

    // ───────────────────────── EXAMS ─────────────────────────

    private function seedExams(): void
    {
        $now = $this->now();
        $made = 0;
        foreach ($this->examDefs($now) as $e) {
            $exists = Exam::query()->where('id', $e['id'])->exists();
            if ($exists && DB::table('attempts')->where('exam_id', $e['id'])->exists()) {
                $this->io?->writeln("  bỏ qua đề đã có lượt làm: {$e['title']}");
                continue;
            }
            Exam::query()->where('id', $e['id'])->delete();
            $coverKey = $this->cover('exam-'.$e['id'], $e['color'][0], $e['color'][1], $e['color'][2], $e['badge'], '');
            Exam::create(['id' => $e['id'], 'title' => $e['title'], 'source' => $e['source'], 'status' => 'PUBLISHED',
                'cover_key' => $coverKey, 'published_at' => $now->subDays($e['days']), 'created_at' => $now->subDays($e['days'] + 1), 'updated_at' => $now->subDays(1)]);
            foreach ($e['sections'] as $s) {
                $sid = $e['id'].'_'.$s['skill'];
                $audioKey = $s['audio_file'] ?? null;
                if ($audioKey && is_file(resource_path("ielts-audio/$audioKey"))) {
                    $buf = file_get_contents(resource_path("ielts-audio/$audioKey"));
                    $key = "exam_media/{$e['id']}/listening.wav";
                    $this->storage->put($key, $buf, 'audio/wav');
                    $audioKey = $key;
                } else {
                    $audioKey = null;
                }
                ExamSection::create(['id' => $sid, 'exam_id' => $e['id'], 'skill' => $s['skill'], 'duration_minutes' => $s['duration'], 'audio_key' => $audioKey]);
                foreach ($s['parts'] as $pi => $p) {
                    $pid = $sid.'_P'.($pi + 1);
                    $stimulus = array_filter([
                        'passage' => $p['passage'] ?? null,
                        'prompt' => $p['prompt'] ?? null,
                        'imageKey' => $p['image'] ?? null,
                        'cueCard' => $p['cue'] ?? null,
                    ], fn ($v) => $v !== null && $v !== '');
                    ExamPart::create(['id' => $pid, 'section_id' => $sid, 'order' => $pi + 1, 'title' => $p['title'], 'stimulus' => (object) $stimulus, 'timing' => $p['timing'] ?? null]);
                    foreach ($p['groups'] as $gi => $g) {
                        $gid = $pid.'_G'.($gi + 1);
                        QuestionGroup::create(['id' => $gid, 'part_id' => $pid, 'order' => $gi + 1, 'instructions' => $g[0], 'type' => $g[1], 'options' => $g[2] ?? null]);
                        foreach ($g[3] as $qn => $q) {
                            Question::create(['id' => $gid.'_Q'.$qn, 'group_id' => $gid, 'number' => $q['n'] ?? $qn,
                                'prompt' => $q['p'], 'options' => $q['o'] ?? null, 'answer_key' => $q['k'] ?? null, 'word_limit' => $q['w'] ?? null]);
                        }
                    }
                }
            }
            $made++;
        }
        $this->io?->writeln("  đề thi: $made");
    }

    /** Câu hỏi viết tắt: [ 'n'=>số, 'p'=>prompt, 'o'=>options, 'k'=>answer_key, 'w'=>word_limit ] */
    private function q(int $n, string $p, ?array $o = null, ?array $k = null, ?int $w = null): array
    {
        // Dữ liệu định nghĩa đôi khi bọc {options:[...]} / {k:{...}} — chuẩn hóa về dạng phẳng.
        if (is_array($o) && isset($o['options']) && is_array($o['options'])) {
            $o = $o['options'];
        }
        if (is_array($k) && array_keys($k) === ['k']) {
            $k = $k['k'];
        }
        // MCQ: choice là chữ cái (A–E) + options có tiền tố "A. " → đổi choice thành nguyên văn option,
        // đồng thời bỏ tiền tố chữ cái khỏi options cho gọn giao diện.
        if (is_array($o) && is_array($k) && isset($k['choice']) && is_string($k['choice']) && preg_match('/^[A-E]$/', $k['choice'])) {
            $idx = ord($k['choice']) - 65;
            $o = array_values(array_map(fn ($x) => preg_replace('/^[A-Z]\.\s*/u', '', (string) $x), $o));
            if (isset($o[$idx])) {
                $k['choice'] = $o[$idx];
            }
        }

        return array_filter(['n' => $n, 'p' => $p, 'o' => $o, 'k' => $k, 'w' => $w], fn ($v) => $v !== null);
    }

    /** Nhóm câu hỏi viết tắt: [instructions, type, options, questions[]] */
    private function grp(string $inst, string $type, array $questions, ?array $options = null): array
    {
        if (is_array($options) && array_keys($options) === ['options']) {
            $options = $options['options'];
        }

        return [$inst, $type, $options, $questions];
    }

    private function examDefs(CarbonImmutable $now): array
    {
        return [
            $this->fullTestExam(),
            $this->readingExam(1),
            $this->readingExam(2),
            $this->listeningExam(),
            $this->writingExam(),
            $this->speakingExam(),
        ];
    }

    // ── FULL TEST ──
    private function fullTestExam(): array
    {
        return [
            'id' => 'IELTS_FULL_01', 'title' => 'IELTS Academic Full Test 1', 'source' => 'ACTUAL_TEST', 'days' => 3, 'badge' => 'FULL TEST', 'color' => [37, 99, 235],
            'sections' => [
                ['skill' => 'LISTENING', 'duration' => 40, 'audio_file' => 'listening-full-01.wav', 'parts' => $this->listeningParts(1)],
                ['skill' => 'READING', 'duration' => 60, 'parts' => $this->readingParts(3)],
                ['skill' => 'WRITING', 'duration' => 60, 'parts' => [
                    ['title' => 'Task 1', 'prompt' => 'The chart below shows the percentage of households in three different countries that owned various household appliances in 2010 and 2020. Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.', 'groups' => [$this->grp('You should spend about 20 minutes on this task.', 'WRITING_TASK', [])]],
                    ['title' => 'Task 2', 'prompt' => 'Some people believe that universities should focus on providing academic knowledge, while others think they should prepare students for the world of work. Discuss both views and give your own opinion. Write at least 250 words.', 'groups' => [$this->grp('You should spend about 40 minutes on this task.', 'WRITING_TASK', [])]],
                ]],
                ['skill' => 'SPEAKING', 'duration' => 14, 'parts' => $this->speakingParts(1)],
            ],
        ];
    }

    // ── LISTENING (4 parts × 10 = 40 câu) ──
    private function listeningParts(int $variant): array
    {
        if ($variant === 2) {
            return $this->listeningPartsV2();
        }
        // Script audio: resources/ielts-audio/listening-*.wav (tạo bằng PowerShell SAPI).
        return [
            ['title' => 'Part 1', 'groups' => [
                $this->grp('Complete the form below. Write NO MORE THAN TWO WORDS AND/OR A NUMBER for each answer.', 'FORM_COMPLETION', [
                    $this->q(1, 'Course name: ______', null, ['k' => ['accept' => ['IELTS Foundation']]]),
                    $this->q(2, 'Start date: ______ 2026', null, ['k' => ['accept' => ['September', 'Sept']]]),
                    $this->q(3, 'Class time: ______ pm', null, ['k' => ['accept' => ['6', 'six']]]),
                    $this->q(4, 'Venue: Room ______', null, ['k' => ['accept' => ['B12', 'B 12']]]),
                    $this->q(5, 'Fee per month: £______', null, ['k' => ['accept' => ['120', 'a hundred and twenty']]]),
                    $this->q(6, 'Bring: student ______ card', null, ['k' => ['accept' => ['ID', 'id']]]),
                    $this->q(7, 'Contact email: ______@ielts4u.vn', null, ['k' => ['accept' => ['info', 'support', 'hello']]]),
                    $this->q(8, 'Parking available: ______', null, ['k' => ['accept' => ['yes', 'free']]]),
                    $this->q(9, 'First lesson topic: ______ skills', null, ['k' => ['accept' => ['listening', 'reading']]]),
                    $this->q(10, 'Homework: complete online ______', null, ['k' => ['accept' => ['exercise', 'test', 'quiz']]]),
                ], ['options' => null]),
            ]],
            ['title' => 'Part 2', 'groups' => [
                $this->grp('Choose the correct letter, A, B or C.', 'MCQ_SINGLE', [
                    $this->q(11, 'The tour guide says the museum was originally built as a…', ['options' => ['library', 'palace', 'market']], ['k' => ['choice' => 'palace']]),
                    $this->q(12, 'Visitors can see the main exhibition on the…', ['options' => ['ground floor', 'first floor', 'second floor']], ['k' => ['choice' => 'first floor']]),
                    $this->q(13, 'The café is located…', ['options' => ['inside the museum', 'next to the entrance', 'in the basement']], ['k' => ['choice' => 'next to the entrance']]),
                    $this->q(14, 'Photography is allowed…', ['options' => ['everywhere', 'without flash only', 'nowhere']], ['k' => ['choice' => 'without flash only']]),
                    $this->q(15, 'The guided tour lasts about…', ['options' => ['30 minutes', '45 minutes', '1 hour']], ['k' => ['choice' => '45 minutes']]),
                    $this->q(16, 'Tickets can be bought…', ['options' => ['only online', 'at the door or online', 'only at the door']], ['k' => ['choice' => 'at the door or online']]),
                    $this->q(17, 'The museum is closed on…', ['options' => ['Mondays', 'Tuesdays', 'Sundays']], ['k' => ['choice' => 'Mondays']]),
                    $this->q(18, 'The special exhibition ends in…', ['options' => ['March', 'April', 'May']], ['k' => ['choice' => 'April']]),
                    $this->q(19, 'Children under 12 enter…', ['options' => ['free', 'half price', 'full price']], ['k' => ['choice' => 'free']]),
                    $this->q(20, 'The guide recommends visiting…', ['options' => ['in the morning', 'at lunchtime', 'in the afternoon']], ['k' => ['choice' => 'in the morning']]),
                ]),
            ]],
            ['title' => 'Part 3', 'groups' => [
                $this->grp('Complete the notes below. Write ONE WORD ONLY for each answer.', 'SENTENCE_COMPLETION', [
                    $this->q(21, 'Problem with the project: lack of ______', null, ['k' => ['accept' => ['time', 'funding', 'resources']]]),
                    $this->q(22, 'Solution suggested: change the ______', null, ['k' => ['accept' => ['deadline', 'schedule', 'plan']]]),
                    $this->q(23, 'The tutor will email the ______', null, ['k' => ['accept' => ['feedback', 'results', 'report']]]),
                    $this->q(24, 'They should meet again on ______', null, ['k' => ['accept' => ['Thursday', 'Friday', 'Wednesday']]]),
                    $this->q(25, 'The presentation should focus on ______', null, ['k' => ['accept' => ['data', 'results', 'findings']]]),
                    $this->q(26, 'Budget needs to be ______', null, ['k' => ['accept' => ['revised', 'checked', 'approved']]]),
                    $this->q(27, 'The report is due in ______ weeks', null, ['k' => ['accept' => ['two', '2', 'three', '3']]]),
                    $this->q(28, 'They agreed to share ______', null, ['k' => ['accept' => ['work', 'tasks', 'notes']]]),
                    $this->q(29, 'The tutor suggests using more ______', null, ['k' => ['accept' => ['examples', 'graphs', 'data']]]),
                    $this->q(30, 'Next step: book the ______', null, ['k' => ['accept' => ['room', 'lab', 'venue']]]),
                ]),
            ]],
            ['title' => 'Part 4', 'groups' => [
                $this->grp('Complete the notes below. Write ONE WORD ONLY for each answer.', 'SENTENCE_COMPLETION', [
                    $this->q(31, 'Lecture topic: the history of ______', null, ['k' => ['accept' => ['cities', 'urbanization', 'settlements']]]),
                    $this->q(32, 'Early settlements grew near ______ sources', null, ['k' => ['accept' => ['water', 'food']]]),
                    $this->q(33, 'Agriculture allowed people to become ______', null, ['k' => ['accept' => ['settled', 'farmers', 'specialists']]]),
                    $this->q(34, 'Cities developed around ______', null, ['k' => ['accept' => ['rivers', 'trade routes', 'resources']]]),
                    $this->q(35, 'The Industrial Revolution changed ______', null, ['k' => ['accept' => ['work', 'production', 'transport']]]),
                    $this->q(36, 'Modern cities face problems with ______', null, ['k' => ['accept' => ['pollution', 'housing', 'transport']]]),
                    $this->q(37, 'Researchers study ______ patterns', null, ['k' => ['accept' => ['migration', 'growth', 'population']]]),
                    $this->q(38, 'Technology helps manage ______', null, ['k' => ['accept' => ['traffic', 'energy', 'waste']]]),
                    $this->q(39, 'Future cities may be more ______', null, ['k' => ['accept' => ['sustainable', 'connected', 'efficient']]]),
                    $this->q(40, 'The lecture ends with a question about ______', null, ['k' => ['accept' => ['planning', 'governance', 'community']]]),
                ]),
            ]],
        ];
    }

    /** Bộ câu hỏi Listening thứ hai — khớp script resources/ielts-audio/listening-practice-01.wav. */
    private function listeningPartsV2(): array
    {
        return [
            ['title' => 'Part 1', 'groups' => [
                $this->grp('Complete the notes below. Write NO MORE THAN TWO WORDS AND/OR A NUMBER for each answer.', 'FORM_COMPLETION', [
                    $this->q(1, 'Hotel name: ______ Hotel', null, ['k' => ['accept' => ['Riverside']]]),
                    $this->q(2, 'Check-in date: ______ March', null, ['k' => ['accept' => ['12', 'twelfth']]]),
                    $this->q(3, 'Check-out date: ______ March', null, ['k' => ['accept' => ['15', 'fifteenth']]]),
                    $this->q(4, 'Room type: ______ room', null, ['k' => ['accept' => ['double']]]),
                    $this->q(5, 'Price per night: £______', null, ['k' => ['accept' => ['185']]]),
                    $this->q(6, 'Confirmation number: ______', null, ['k' => ['accept' => ['7429', 'seven four two nine']]]),
                    $this->q(7, 'Breakfast served from ______ am', null, ['k' => ['accept' => ['7', 'seven']]]),
                    $this->q(8, 'Check-in time from ______ pm', null, ['k' => ['accept' => ['2', 'two']]]),
                    $this->q(9, 'Car park costs £______ per night', null, ['k' => ['accept' => ['10', 'ten']]]),
                    $this->q(10, 'Breakfast is served in the ______ on the ground floor', null, ['k' => ['accept' => ['restaurant']]]),
                ]),
            ]],
            ['title' => 'Part 2', 'groups' => [
                $this->grp('Choose the correct letter, A, B or C.', 'MCQ_SINGLE', [
                    $this->q(11, 'The library is located…', ['options' => ['next to the main gate', 'opposite the main gate', 'behind the student union']], ['k' => ['choice' => 'opposite the main gate']]),
                    $this->q(12, 'The student union is…', ['options' => ['opposite the library', 'next to the library', 'in the city centre']], ['k' => ['choice' => 'next to the library']]),
                    $this->q(13, 'The science building is…', ['options' => ['in front of the library', 'behind the student union', 'next to the sports centre']], ['k' => ['choice' => 'behind the student union']]),
                    $this->q(14, 'The sports centre is to the…', ['options' => ['west of campus', 'north of the library', 'east of the science building']], ['k' => ['choice' => 'east of the science building']]),
                    $this->q(15, 'The canteen is currently…', ['options' => ['open as usual', 'closed for renovation', 'moved to a new building']], ['k' => ['choice' => 'closed for renovation']]),
                    $this->q(16, 'Free shuttle buses run every…', ['options' => ['5 minutes', '10 minutes', '15 minutes']], ['k' => ['choice' => '15 minutes']]),
                    $this->q(17, 'Shuttle buses depart from…', ['options' => ['the main gate', 'the city centre', 'the sports centre']], ['k' => ['choice' => 'the city centre']]),
                    $this->q(18, 'The guided tour starts at…', ['options' => ['9 am', '10 am', '11 am']], ['k' => ['choice' => '10 am']]),
                    $this->q(19, 'The campus is on the…', ['options' => ['south side of the river', 'north side of the river', 'east side of the city']], ['k' => ['choice' => 'north side of the river']]),
                    $this->q(20, 'The tour guide will meet visitors at…', ['options' => ['the library', 'the main entrance', 'the student union']], ['k' => ['choice' => 'the main entrance']]),
                ]),
            ]],
            ['title' => 'Part 3', 'groups' => [
                $this->grp('Complete the notes below. Write ONE WORD ONLY for each answer.', 'SENTENCE_COMPLETION', [
                    $this->q(21, 'Problem: struggling with the ______ section', null, ['k' => ['accept' => ['methodology']]]),
                    $this->q(22, 'Tutor suggests reading the second ______', null, ['k' => ['accept' => ['article']]]),
                    $this->q(23, 'The article explains the ______ method', null, ['k' => ['accept' => ['sampling']]]),
                    $this->q(24, 'First task: revise the ______ review', null, ['k' => ['accept' => ['literature']]]),
                    $this->q(25, 'Add more ______ sources', null, ['k' => ['accept' => ['recent']]]),
                    $this->q(26, 'Draft deadline: ______ April', null, ['k' => ['accept' => ['28', 'twenty eighth', 'twenty-eight']]]),
                    $this->q(27, 'Time remaining: about ______ weeks', null, ['k' => ['accept' => ['4', 'four']]]),
                    $this->q(28, 'Book a supervision meeting for ______', null, ['k' => ['accept' => ['Tuesday']]]),
                    $this->q(29, 'Tutor suggests starting ______', null, ['k' => ['accept' => ['early']]]),
                    $this->q(30, 'The project topic is ______', null, ['k' => ['accept' => ['research']]]),
                ]),
            ]],
            ['title' => 'Part 4', 'groups' => [
                $this->grp('Complete the notes below. Write ONE WORD ONLY for each answer.', 'SENTENCE_COMPLETION', [
                    $this->q(31, 'Oceans cover more than ______ percent of Earth', null, ['k' => ['accept' => ['70', 'seventy']]]),
                    $this->q(32, 'Oceans absorb heat and ______ dioxide', null, ['k' => ['accept' => ['carbon']]]),
                    $this->q(33, 'Threats include overfishing, pollution and rising sea ______', null, ['k' => ['accept' => ['temperatures']]]),
                    $this->q(34, 'Coral reefs are called the rainforests of the ______', null, ['k' => ['accept' => ['sea', 'ocean']]]),
                    $this->q(35, 'Warmer water causes coral ______', null, ['k' => ['accept' => ['bleaching']]]),
                    $this->q(36, 'Marine protected areas may help ecosystems ______', null, ['k' => ['accept' => ['recover']]]),
                    $this->q(37, 'Plastic pollution reaches even ______ parts of the ocean', null, ['k' => ['accept' => ['remote']]]),
                    $this->q(38, 'Millions depend on oceans for food and ______', null, ['k' => ['accept' => ['income']]]),
                    $this->q(39, 'Oceans play a role in the global ______ system', null, ['k' => ['accept' => ['climate']]]),
                    $this->q(40, 'Biodiversity is reduced when habitats are ______', null, ['k' => ['accept' => ['destroyed']]]),
                ]),
            ]],
        ];
    }

    // ── READING (3 passages × ~13 câu = 40) ──
    private function readingParts(int $variant): array
    {
        $passages = $this->readingPassages($variant);
        $parts = [];
        $qn = 1;
        foreach ($passages as $i => $p) {
            $groups = [];
            foreach ($p['groups'] as $g) {
                $questions = [];
                foreach ($g['questions'] as $qdef) {
                    $questions[] = $this->q($qn++, $qdef[0], $qdef[1] ?? null, $qdef[2] ?? null, $qdef[3] ?? null);
                }
                $groups[] = $this->grp($g['inst'], $g['type'], $questions, $g['options'] ?? null);
            }
            $parts[] = ['title' => "Passage ".($i + 1).": ".$p['title'], 'passage' => $p['passage'], 'groups' => $groups];
        }
        return $parts;
    }

    private function readingPassages(int $variant): array
    {
        if ($variant === 1) {
            return [
                ['title' => 'Urban Gardens', 'passage' => "Urban gardens have become a common feature of many cities over the past two decades. Residents use small plots of land — often on rooftops, in parks, or on vacant lots — to grow vegetables, herbs and flowers.\n\nResearchers have found that these gardens offer benefits beyond food production. They help reduce urban temperatures, support pollinating insects such as bees and butterflies, and provide green space in dense neighbourhoods. A study in one European capital reported that areas with community gardens recorded surface temperatures up to three degrees lower than surrounding streets in summer.\n\nHowever, the movement faces challenges. Access to land is limited because most urban space is privately owned. Many gardens operate under temporary agreements with landowners, which makes long-term planning difficult. Funding is another issue: most gardens rely on volunteers and small donations rather than government support.\n\nDespite these difficulties, urban gardening continues to grow in popularity. Advocates argue that cities should treat community gardens as essential infrastructure, similar to parks or libraries, because they strengthen social ties and improve residents' wellbeing.",
                    'groups' => [
                        ['inst' => 'Do the following statements agree with the information given in the passage? Write TRUE, FALSE or NOT GIVEN.', 'type' => 'TFNG', 'questions' => [
                            ['Urban gardens first appeared in cities during the 18th century.', null, ['k' => ['choice' => 'NOT GIVEN']]],
                            ['Most urban gardens are maintained by volunteers.', null, ['k' => ['choice' => 'TRUE']]],
                            ['The study measured changes in soil quality.', null, ['k' => ['choice' => 'FALSE']]],
                            ['Community gardens can lower surface temperatures.', null, ['k' => ['choice' => 'TRUE']]],
                            ['All urban gardens have secure long-term land agreements.', null, ['k' => ['choice' => 'FALSE']]],
                            ['Governments provide most of the funding for urban gardens.', null, ['k' => ['choice' => 'FALSE']]],
                        ]],
                        ['inst' => 'Choose the correct letter, A, B, C or D.', 'type' => 'MCQ_SINGLE', 'questions' => [
                            ['According to the passage, urban gardens are mainly found…', ['A. in private homes', 'B. on rooftops, in parks and on vacant lots', 'C. only in rural areas', 'D. in government buildings'], ['k' => ['choice' => 'B']]],
                            ['The European study found that gardens reduced temperatures by…', ['A. one degree', 'B. two degrees', 'C. up to three degrees', 'D. five degrees'], ['k' => ['choice' => 'C']]],
                            ['A major difficulty for urban gardens is…', ['A. lack of volunteers', 'B. limited access to land', 'C. poor soil quality', 'D. too many rules'], ['k' => ['choice' => 'B']]],
                            ['Advocates compare community gardens to…', ['A. schools', 'B. hospitals', 'C. parks and libraries', 'D. shopping centres'], ['k' => ['choice' => 'C']]],
                        ]],
                        ['inst' => 'Complete the sentences below. Choose ONE WORD ONLY from the passage.', 'type' => 'SENTENCE_COMPLETION', 'questions' => [
                            ['Gardens support pollinating insects such as bees and ______.', null, ['k' => ['accept' => ['butterflies']]], 1],
                            ['Many gardens rely on temporary agreements with ______.', null, ['k' => ['accept' => ['landowners']]], 1],
                            ['Funding comes mainly from volunteers and small ______.', null, ['k' => ['accept' => ['donations']]], 1],
                            ['Gardens strengthen social ______ and wellbeing.', null, ['k' => ['accept' => ['ties']]], 1],
                        ]],
                    ]],
                ['title' => 'The History of Coffee', 'passage' => "Coffee has a long and complex history that stretches back more than a thousand years. According to legend, the plant was discovered in Ethiopia when a goat herder noticed that his animals became unusually energetic after eating the berries of a certain shrub.\n\nThe drink we recognise today was first prepared in the Arabian Peninsula, probably in the 15th century. Coffee houses — known as qahveh khaneh — quickly became centres of social and intellectual life in cities such as Mecca, Cairo and Istanbul. For a time, however, coffee was banned in some regions because religious leaders feared it encouraged idle conversation.\n\nCoffee reached Europe in the 17th century and was initially met with suspicion. When Pope Clement VIII tasted it, legend says he declared it too delicious to remain the devil's drink and gave it his blessing. European coffee houses soon multiplied, becoming places where merchants, writers and philosophers gathered to exchange ideas.\n\nToday, coffee is one of the most traded commodities in the world. Brazil and Vietnam are the largest producers, while consumption is highest in countries such as Finland and Norway. Whether enjoyed as a morning ritual or a social drink, coffee continues to shape economies and cultures on every continent.",
                    'groups' => [
                        ['inst' => 'Do the following statements agree with the information given in the passage? Write TRUE, FALSE or NOT GIVEN.', 'type' => 'TFNG', 'questions' => [
                            ['Coffee plants were first cultivated in Brazil.', null, ['k' => ['choice' => 'FALSE']]],
                            ['The legend says goats became energetic after eating coffee berries.', null, ['k' => ['choice' => 'TRUE']]],
                            ['Coffee houses appeared first in European cities.', null, ['k' => ['choice' => 'FALSE']]],
                            ['Pope Clement VIII banned coffee when he first tasted it.', null, ['k' => ['choice' => 'FALSE']]],
                            ['Finland has one of the highest coffee consumption rates.', null, ['k' => ['choice' => 'TRUE']]],
                            ['Vietnam is the world\'s largest coffee producer.', null, ['k' => ['choice' => 'FALSE']]],
                        ]],
                        ['inst' => 'Choose the correct letter, A, B, C or D.', 'type' => 'MCQ_SINGLE', 'questions' => [
                            ['According to legend, coffee was discovered by…', ['A. a farmer', 'B. a goat herder', 'C. a merchant', 'D. a monk'], ['k' => ['choice' => 'B']]],
                            ['Coffee houses were important in the Arab world because they were centres of…', ['A. religious worship', 'B. political power', 'C. social and intellectual life', 'D. military training'], ['k' => ['choice' => 'C']]],
                            ['Coffee was sometimes banned because people feared it…', ['A. caused illness', 'B. was too expensive', 'C. encouraged idle conversation', 'D. harmed crops'], ['k' => ['choice' => 'C']]],
                            ['Coffee reached Europe in which century?', ['A. 15th', 'B. 16th', 'C. 17th', 'D. 18th'], ['k' => ['choice' => 'C']]],
                        ]],
                        ['inst' => 'Complete the notes below. Write ONE WORD ONLY from the passage.', 'type' => 'SENTENCE_COMPLETION', 'questions' => [
                            ['The first coffee houses were called ______.', null, ['k' => ['accept' => ['qahveh khaneh']]], 2],
                            ['Coffee houses became places where merchants and philosophers exchanged ______.', null, ['k' => ['accept' => ['ideas']]], 1],
                            ['The two largest coffee producers are Brazil and ______.', null, ['k' => ['accept' => ['Vietnam']]], 1],
                            ['Coffee is described as one of the most ______ commodities in the world.', null, ['k' => ['accept' => ['traded']]], 1],
                        ]],
                    ]],
                ['title' => 'The Future of Work', 'passage' => "The nature of work is changing faster than at any point in human history. Automation, artificial intelligence and remote technologies are reshaping which jobs exist, where they are performed, and how they are organised.\n\nSome analysts predict that up to forty percent of current job tasks could be automated within two decades. Routine, predictable work — such as data entry, basic manufacturing and simple customer service — is most at risk. However, jobs requiring creativity, emotional intelligence and complex problem-solving are expected to grow. Healthcare, education and renewable energy are among the sectors projected to expand.\n\nRemote work, accelerated by the COVID-19 pandemic, has also become a permanent feature for many industries. Companies report that employees value flexibility, yet managers struggle with collaboration and company culture when teams are distributed. Hybrid models, combining office and home working, are emerging as a compromise.\n\nExperts agree that the most important skill for future workers is not a specific technical ability but the capacity to learn continuously. As technologies evolve, the workers who thrive will be those who can adapt, retrain and work effectively alongside machines rather than compete with them.",
                    'groups' => [
                        ['inst' => 'Do the following statements agree with the information given in the passage? Write TRUE, FALSE or NOT GIVEN.', 'type' => 'TFNG', 'questions' => [
                            ['Automation will eliminate all routine jobs within ten years.', null, ['k' => ['choice' => 'NOT GIVEN']]],
                            ['Jobs requiring emotional intelligence are expected to grow.', null, ['k' => ['choice' => 'TRUE']]],
                            ['Remote work became widespread before the pandemic.', null, ['k' => ['choice' => 'FALSE']]],
                            ['All companies prefer fully remote working models.', null, ['k' => ['choice' => 'FALSE']]],
                            ['Healthcare is predicted to expand as a sector.', null, ['k' => ['choice' => 'TRUE']]],
                            ['Technical skills are the most important for future workers.', null, ['k' => ['choice' => 'FALSE']]],
                        ]],
                        ['inst' => 'Choose the correct letter, A, B, C or D.', 'type' => 'MCQ_SINGLE', 'questions' => [
                            ['Up to what percentage of job tasks could be automated?', ['A. 20%', 'B. 40%', 'C. 60%', 'D. 80%'], ['k' => ['choice' => 'B']]],
                            ['Which sector is NOT listed as expected to expand?', ['A. healthcare', 'B. education', 'C. manufacturing', 'D. renewable energy'], ['k' => ['choice' => 'C']]],
                            ['Managers struggle with remote work mainly because of…', ['A. higher costs', 'B. collaboration and company culture', 'C. slower internet', 'D. fewer employees'], ['k' => ['choice' => 'B']]],
                            ['The passage suggests future workers should focus on…', ['A. specific technical skills', 'B. the ability to learn continuously', 'C. working longer hours', 'D. avoiding machines'], ['k' => ['choice' => 'B']]],
                        ]],
                        ['inst' => 'Complete the sentences below. Write NO MORE THAN TWO WORDS from the passage.', 'type' => 'SENTENCE_COMPLETION', 'questions' => [
                            ['Routine work such as data entry is most at ______.', null, ['k' => ['accept' => ['risk']]], 1],
                            ['Hybrid models combine office and ______ working.', null, ['k' => ['accept' => ['home']]], 1],
                            ['Future workers should work alongside machines rather than ______ with them.', null, ['k' => ['accept' => ['compete']]], 1],
                            ['The key skill mentioned is the capacity to learn ______.', null, ['k' => ['accept' => ['continuously']]], 1],
                        ]],
                    ]],
            ];
        }
        if ($variant === 3) {
            return $this->readingPassagesV3();
        }
        // Variant 2 — passages khác
        return [
            ['title' => 'Sleep and Memory', 'passage' => "Sleep plays a critical role in how memories are formed and stored. While the brain appears quiet during sleep, it is in fact highly active, processing the experiences of the day.\n\nScientists distinguish between two main stages of sleep. During deep sleep, also called slow-wave sleep, the brain consolidates declarative memories — facts and events. During REM sleep, when dreaming occurs, procedural memories — skills and habits — are strengthened. This division explains why students who sleep well after learning perform better on tests of both knowledge and skills.\n\nSleep deprivation has serious consequences for memory. Even one night without adequate sleep can impair the ability to form new memories. Chronic sleep loss is linked to difficulties with concentration, decision-making and emotional regulation.\n\nPractical advice for students is straightforward: prioritise seven to nine hours of sleep, avoid screens before bed, and review material shortly before sleeping, when the brain is primed to consolidate it.",
                'groups' => [
                    ['inst' => 'Do the following statements agree with the information given in the passage? Write TRUE, FALSE or NOT GIVEN.', 'type' => 'TFNG', 'questions' => [
                        ['The brain is inactive during sleep.', null, ['k' => ['choice' => 'FALSE']]],
                        ['Deep sleep helps store facts and events.', null, ['k' => ['choice' => 'TRUE']]],
                        ['REM sleep is when dreaming never occurs.', null, ['k' => ['choice' => 'FALSE']]],
                        ['One night of poor sleep has no effect on memory.', null, ['k' => ['choice' => 'FALSE']]],
                        ['Students should review material before sleeping.', null, ['k' => ['choice' => 'TRUE']]],
                        ['The ideal sleep duration is five hours for adults.', null, ['k' => ['choice' => 'FALSE']]],
                    ]],
                    ['inst' => 'Choose the correct letter, A, B, C or D.', 'type' => 'MCQ_SINGLE', 'questions' => [
                        ['Declarative memories include…', ['A. skills and habits', 'B. facts and events', 'C. dreams', 'D. motor skills'], ['k' => ['choice' => 'B']]],
                        ['Procedural memories are strengthened during…', ['A. deep sleep', 'B. REM sleep', 'C. waking hours', 'D. naps only'], ['k' => ['choice' => 'B']]],
                        ['Chronic sleep loss affects…', ['A. only memory', 'B. concentration, decision-making and emotions', 'C. only physical health', 'D. nothing significant'], ['k' => ['choice' => 'B']]],
                        ['The recommended sleep duration is…', ['A. 5–6 hours', 'B. 7–9 hours', 'C. 10–12 hours', 'D. as much as possible'], ['k' => ['choice' => 'B']]],
                    ]],
                    ['inst' => 'Complete the sentences below. Write ONE WORD ONLY from the passage.', 'type' => 'SENTENCE_COMPLETION', 'questions' => [
                        ['Deep sleep is also called ______ sleep.', null, ['k' => ['accept' => ['slow-wave', 'slow wave']]], 2],
                        ['During REM sleep, ______ occurs.', null, ['k' => ['accept' => ['dreaming']]], 1],
                        ['Sleep deprivation impairs the ability to form new ______.', null, ['k' => ['accept' => ['memories']]], 1],
                        ['Avoid ______ before bed.', null, ['k' => ['accept' => ['screens']]], 1],
                    ]],
                ]],
            ['title' => 'The Rise of Electric Vehicles', 'passage' => "Electric vehicles (EVs) have moved from a niche product to a mainstream choice in little more than a decade. Falling battery costs, government incentives and growing environmental concern have combined to make EVs increasingly attractive to consumers.\n\nThe environmental argument is compelling. EVs produce zero tailpipe emissions, and as electricity grids incorporate more renewable energy, their overall carbon footprint continues to shrink. A 2024 study estimated that an EV driven for its lifetime emits roughly half the carbon of a comparable petrol car, even accounting for battery production.\n\nHowever, challenges remain. Charging infrastructure is uneven — abundant in cities but sparse in rural areas. Battery production requires minerals such as lithium and cobalt, whose extraction has environmental and ethical concerns. And while prices have fallen, EVs still typically cost more upfront than conventional cars, though lower running costs can offset this over time.\n\nMost analysts expect EVs to dominate new car sales within the next ten to fifteen years. The transition will be uneven, with some regions adapting faster than others, but the direction of travel is clear.",
                'groups' => [
                    ['inst' => 'Do the following statements agree with the information given in the passage? Write TRUE, FALSE or NOT GIVEN.', 'type' => 'TFNG', 'questions' => [
                        ['EVs were always a mainstream product.', null, ['k' => ['choice' => 'FALSE']]],
                        ['EVs produce no tailpipe emissions.', null, ['k' => ['choice' => 'TRUE']]],
                        ['An EV emits less carbon than a petrol car over its lifetime.', null, ['k' => ['choice' => 'TRUE']]],
                        ['Charging infrastructure is equally available everywhere.', null, ['k' => ['choice' => 'FALSE']]],
                        ['Lithium extraction has no environmental concerns.', null, ['k' => ['choice' => 'FALSE']]],
                        ['EVs are always cheaper than petrol cars.', null, ['k' => ['choice' => 'FALSE']]],
                    ]],
                    ['inst' => 'Choose the correct letter, A, B, C or D.', 'type' => 'MCQ_SINGLE', 'questions' => [
                        ['Battery costs have…', ['A. risen', 'B. fallen', 'C. stayed the same', 'D. doubled'], ['k' => ['choice' => 'B']]],
                        ['Charging infrastructure is best described as…', ['A. abundant everywhere', 'B. sparse everywhere', 'C. uneven', 'D. non-existent'], ['k' => ['choice' => 'C']]],
                        ['The study compared EV emissions to…', ['A. diesel cars', 'B. petrol cars', 'C. bicycles', 'D. trains'], ['k' => ['choice' => 'B']]],
                        ['Analysts expect EVs to dominate sales within…', ['A. 5 years', 'B. 10–15 years', 'C. 50 years', 'D. never'], ['k' => ['choice' => 'B']]],
                    ]],
                    ['inst' => 'Complete the sentences below. Write NO MORE THAN TWO WORDS from the passage.', 'type' => 'SENTENCE_COMPLETION', 'questions' => [
                        ['EVs have moved from niche to ______ choice.', null, ['k' => ['accept' => ['mainstream']]], 1],
                        ['Battery production requires minerals such as lithium and ______.', null, ['k' => ['accept' => ['cobalt']]], 1],
                        ['Lower ______ costs can offset the higher upfront price.', null, ['k' => ['accept' => ['running']]], 1],
                        ['The transition to EVs will be ______ across regions.', null, ['k' => ['accept' => ['uneven']]], 1],
                    ]],
                ]],
            ['title' => 'The Psychology of Habits', 'passage' => "Habits shape a large part of daily life, yet most people understand them poorly. A habit is an automatic behaviour triggered by a cue and rewarded by a positive outcome. Once formed, habits require little conscious effort — which is why they can be so powerful for good or ill.\n\nResearch suggests that habits follow a loop: cue, routine, reward. The cue triggers the behaviour, the routine is the behaviour itself, and the reward reinforces it. Understanding this loop is the first step to changing unwanted habits. To break a habit, identify its cue and replace the routine with a healthier alternative that delivers a similar reward.\n\nForming new habits takes time. Studies commonly cite around two months, though the range is wide — anywhere from 18 days to 254 days depending on the behaviour and the person. Consistency matters more than intensity: practising a new behaviour daily, even briefly, builds the neural pathways faster than occasional long sessions.\n\nThe good news is that small habits compound. A few minutes of exercise daily, a few pages of reading, or a short meditation practice can, over months, produce significant improvements in health, knowledge and wellbeing.",
                'groups' => [
                    ['inst' => 'Do the following statements agree with the information given in the passage? Write TRUE, FALSE or NOT GIVEN.', 'type' => 'TFNG', 'questions' => [
                        ['Habits require significant conscious effort to maintain.', null, ['k' => ['choice' => 'FALSE']]],
                        ['A habit consists of a cue, routine and reward.', null, ['k' => ['choice' => 'TRUE']]],
                        ['All habits take exactly 66 days to form.', null, ['k' => ['choice' => 'FALSE']]],
                        ['Consistency is more important than intensity when forming habits.', null, ['k' => ['choice' => 'TRUE']]],
                        ['Small habits cannot produce significant improvements.', null, ['k' => ['choice' => 'FALSE']]],
                        ['Replacing the routine is the only way to change a habit.', null, ['k' => ['choice' => 'NOT GIVEN']]],
                    ]],
                    ['inst' => 'Choose the correct letter, A, B, C or D.', 'type' => 'MCQ_SINGLE', 'questions' => [
                        ['The cue in the habit loop is…', ['A. the behaviour itself', 'B. what triggers the behaviour', 'C. the reward', 'D. the outcome'], ['k' => ['choice' => 'B']]],
                        ['To break a habit, you should…', ['A. remove the cue entirely', 'B. replace the routine', 'C. ignore the reward', 'D. wait for it to disappear'], ['k' => ['choice' => 'B']]],
                        ['The range for habit formation is…', ['A. 18–254 days', 'B. exactly 66 days', 'C. one week', 'D. one year'], ['k' => ['choice' => 'A']]],
                        ['Small habits are described as…', ['A. useless', 'B. powerful when compounded', 'C. difficult to maintain', 'D. only for athletes'], ['k' => ['choice' => 'B']]],
                    ]],
                    ['inst' => 'Complete the sentences below. Write ONE WORD ONLY from the passage.', 'type' => 'SENTENCE_COMPLETION', 'questions' => [
                        ['A habit is an ______ behaviour.', null, ['k' => ['accept' => ['automatic']]], 1],
                        ['The reward ______ the habit loop.', null, ['k' => ['accept' => ['reinforces']]], 1],
                        ['Practising daily builds ______ pathways faster.', null, ['k' => ['accept' => ['neural']]], 1],
                        ['Habits can be powerful for good or ______.', null, ['k' => ['accept' => ['ill']]], 1],
                    ]],
                ]],
        ];
    }

    /** Bộ passage thứ ba — dùng cho Full Test (không trùng với 2 đề Reading Practice). */
    private function readingPassagesV3(): array
    {
        return [
            ['title' => 'The Science of Gratitude', 'passage' => "Gratitude — the practice of noticing and appreciating the good things in life — has been studied extensively by psychologists in recent decades. Research consistently links gratitude to improved mental health, better sleep, stronger relationships and even physical wellbeing.\n\nOne influential study asked participants to write down three things they were grateful for each week. After ten weeks, the gratitude group reported significantly higher levels of happiness and life satisfaction compared with a control group that wrote about daily events. Brain imaging studies have also found that practising gratitude activates regions associated with reward and positive emotion.\n\nHowever, gratitude is not without critics. Some researchers warn that excessive focus on positivity can lead to toxic positivity — the suppression of legitimate negative emotions. Others note that gratitude practices may feel hollow to people experiencing genuine hardship. The most balanced view suggests gratitude works best when combined with realistic acknowledgement of difficulties.\n\nSimple practices include keeping a gratitude journal, expressing thanks to others, and mentally noting positive experiences before sleep. Most studies suggest benefits appear within weeks of regular practice.",
                'groups' => [
                    ['inst' => 'Do the following statements agree with the information given in the passage? Write TRUE, FALSE or NOT GIVEN.', 'type' => 'TFNG', 'questions' => [
                        ['Gratitude has been linked to better physical health.', null, ['k' => ['choice' => 'TRUE']]],
                        ['Participants wrote about three things daily.', null, ['k' => ['choice' => 'FALSE']]],
                        ['The gratitude group showed higher happiness after ten weeks.', null, ['k' => ['choice' => 'TRUE']]],
                        ['Brain imaging found gratitude activates reward regions.', null, ['k' => ['choice' => 'TRUE']]],
                        ['All researchers agree gratitude is always beneficial.', null, ['k' => ['choice' => 'FALSE']]],
                        ['Benefits of gratitude appear after several months.', null, ['k' => ['choice' => 'FALSE']]],
                    ]],
                    ['inst' => 'Choose the correct letter, A, B, C or D.', 'type' => 'MCQ_SINGLE', 'questions' => [
                        ['The study asked participants to write weekly about…', ['A. their problems', 'B. things they were grateful for', 'C. their daily schedule', 'D. future goals'], ['k' => ['choice' => 'B']]],
                        ['“Toxic positivity” refers to…', ['A. feeling genuinely grateful', 'B. suppressing negative emotions in favour of positivity', 'C. writing in a gratitude journal', 'D. studying brain activity'], ['k' => ['choice' => 'B']]],
                        ['Critics say gratitude practices may feel…', ['A. too easy', 'B. hollow during hardship', 'C. expensive', 'D. time-consuming'], ['k' => ['choice' => 'B']]],
                        ['Which practice is NOT mentioned?', ['A. gratitude journal', 'B. expressing thanks', 'C. meditation apps', 'D. noting positives before sleep'], ['k' => ['choice' => 'C']]],
                    ]],
                    ['inst' => 'Complete the sentences below. Write NO MORE THAN TWO WORDS from the passage.', 'type' => 'SENTENCE_COMPLETION', 'questions' => [
                        ['Gratitude improves mental health, sleep, relationships and physical ______.', null, ['k' => ['accept' => ['wellbeing']]], 1],
                        ['The control group wrote about daily ______.', null, ['k' => ['accept' => ['events']]], 1],
                        ['The balanced view combines gratitude with acknowledging ______.', null, ['k' => ['accept' => ['difficulties']]], 1],
                        ['Most studies show benefits within ______ of regular practice.', null, ['k' => ['accept' => ['weeks']]], 1],
                    ]],
                ]],
            ['title' => 'The Bicycle: A Vehicle for Change', 'passage' => "The bicycle is one of the most efficient machines ever invented. A rider can travel three times farther on the energy equivalent of a slice of bread compared with walking. This efficiency has made the bicycle a transformative vehicle throughout history.\n\nInvented in the early nineteenth century, the bicycle evolved rapidly. The safety bicycle, introduced in the 1880s with two equal-sized wheels and a chain drive, is recognisable as the modern bicycle. Within decades, cycling became a popular form of transport and recreation across Europe and North America.\n\nToday, bicycles serve many purposes. In many Asian cities, cycling remains the dominant mode of transport for millions of commuters. In Europe, cycling infrastructure — dedicated lanes, bike-sharing schemes and traffic laws — has made cycling safer and more convenient. Cargo bicycles are increasingly used for urban deliveries, while electric bicycles have expanded cycling's reach to older riders and hilly terrain.\n\nThe environmental benefits are substantial. Cycling produces no emissions, requires minimal resources and reduces traffic congestion. Health benefits are equally clear: regular cycling improves cardiovascular fitness, mental health and air quality in cities. As urban areas grapple with congestion and pollution, the humble bicycle is experiencing a renaissance.",
                'groups' => [
                    ['inst' => 'Do the following statements agree with the information given in the passage? Write TRUE, FALSE or NOT GIVEN.', 'type' => 'TFNG', 'questions' => [
                        ['A cyclist travels three times farther than a walker on the same energy.', null, ['k' => ['choice' => 'TRUE']]],
                        ['The first bicycles had three wheels.', null, ['k' => ['choice' => 'FALSE']]],
                        ['The safety bicycle appeared in the 1880s.', null, ['k' => ['choice' => 'TRUE']]],
                        ['Cycling is the dominant transport in all European cities.', null, ['k' => ['choice' => 'FALSE']]],
                        ['Electric bicycles help older riders and hilly areas.', null, ['k' => ['choice' => 'TRUE']]],
                        ['Cycling increases traffic congestion.', null, ['k' => ['choice' => 'FALSE']]],
                    ]],
                    ['inst' => 'Choose the correct letter, A, B, C or D.', 'type' => 'MCQ_SINGLE', 'questions' => [
                        ['The bicycle was invented in…', ['A. the 18th century', 'B. the early 19th century', 'C. the 20th century', 'D. the 17th century'], ['k' => ['choice' => 'B']]],
                        ['The safety bicycle is characterised by…', ['A. three wheels', 'B. two equal-sized wheels and a chain drive', 'C. no pedals', 'D. a wooden frame only'], ['k' => ['choice' => 'B']]],
                        ['Cargo bicycles are mainly used for…', ['A. racing', 'B. urban deliveries', 'C. mountain trails', 'D. exercise only'], ['k' => ['choice' => 'B']]],
                        ['Which benefit of cycling is NOT mentioned?', ['A. zero emissions', 'B. improved mental health', 'C. cheaper than all other transport', 'D. reduced congestion'], ['k' => ['choice' => 'C']]],
                    ]],
                    ['inst' => 'Complete the sentences below. Write NO MORE THAN TWO WORDS from the passage.', 'type' => 'SENTENCE_COMPLETION', 'questions' => [
                        ['The bicycle requires minimal ______ to produce.', null, ['k' => ['accept' => ['resources']]], 1],
                        ['Cycling improves cardiovascular ______.', null, ['k' => ['accept' => ['fitness']]], 1],
                        ['In Asia, cycling is dominant for millions of ______.', null, ['k' => ['accept' => ['commuters']]], 1],
                        ['The bicycle is experiencing a ______ in urban areas.', null, ['k' => ['accept' => ['renaissance']]], 1],
                    ]],
                ]],
            ['title' => 'Remote Work: Promise and Peril', 'passage' => "Remote work has transformed the modern workplace. What began as an emergency measure during the pandemic has become a permanent arrangement for millions of workers worldwide. Surveys show that a majority of employees prefer hybrid models — working some days at home and some in the office — over fully remote or fully office-based arrangements.\n\nThe benefits are well documented. Remote work eliminates commuting time, reduces office costs and allows companies to hire talent regardless of location. Employees report better work-life balance and higher job satisfaction. Some studies even suggest remote workers are more productive due to fewer distractions.\n\nHowever, remote work also presents challenges. Junior employees may miss out on mentorship and networking opportunities that occur naturally in offices. Team cohesion can suffer when colleagues rarely meet in person. Managers sometimes struggle to monitor performance and maintain company culture. Isolation and blurred boundaries between work and home life contribute to burnout for some workers.\n\nThe consensus emerging among organisations is that hybrid work — typically two or three office days per week — offers the best balance. Companies that invest in good digital tools, clear communication norms and occasional in-person gatherings report the highest satisfaction from both employees and managers.",
                'groups' => [
                    ['inst' => 'Do the following statements agree with the information given in the passage? Write TRUE, FALSE or NOT GIVEN.', 'type' => 'TFNG', 'questions' => [
                        ['Remote work began as a permanent arrangement before the pandemic.', null, ['k' => ['choice' => 'FALSE']]],
                        ['Most employees prefer hybrid models.', null, ['k' => ['choice' => 'TRUE']]],
                        ['Remote work always increases productivity.', null, ['k' => ['choice' => 'NOT GIVEN']]],
                        ['Junior employees may miss mentorship opportunities.', null, ['k' => ['choice' => 'TRUE']]],
                        ['Hybrid work typically means two or three office days.', null, ['k' => ['choice' => 'TRUE']]],
                        ['All remote workers experience burnout.', null, ['k' => ['choice' => 'FALSE']]],
                    ]],
                    ['inst' => 'Choose the correct letter, A, B, C or D.', 'type' => 'MCQ_SINGLE', 'questions' => [
                        ['Remote work allows companies to…', ['A. reduce salaries', 'B. hire talent regardless of location', 'C. eliminate all meetings', 'D. close offices permanently'], ['k' => ['choice' => 'B']]],
                        ['A challenge of remote work is…', ['A. longer commuting', 'B. isolation and blurred work-home boundaries', 'C. higher office costs', 'D. mandatory overtime'], ['k' => ['choice' => 'B']]],
                        ['The best balance according to the passage is…', ['A. fully remote', 'B. fully office-based', 'C. hybrid work', 'D. four-day weeks'], ['k' => ['choice' => 'C']]],
                        ['Companies with high satisfaction invest in…', ['A. more meetings', 'B. digital tools and clear communication', 'C. stricter monitoring', 'D. longer hours'], ['k' => ['choice' => 'B']]],
                    ]],
                    ['inst' => 'Complete the sentences below. Write NO MORE THAN TWO WORDS from the passage.', 'type' => 'SENTENCE_COMPLETION', 'questions' => [
                        ['Remote work eliminates ______ time.', null, ['k' => ['choice' => 'commuting']]],
                        ['Team ______ can suffer when colleagues rarely meet.', null, ['k' => ['accept' => ['cohesion']]], 1],
                        ['Blurred boundaries contribute to ______ for some workers.', null, ['k' => ['accept' => ['burnout']]], 1],
                        ['Occasional in-person ______ help maintain culture.', null, ['k' => ['accept' => ['gatherings', 'meetings']]], 1],
                    ]],
                ]],
        ];
    }

    // ── WRITING PRACTICE ──
    private function writingExam(): array
    {
        return [
            'id' => 'IELTS_WRITING_01', 'title' => 'IELTS Writing Practice Test 1', 'source' => 'ACTUAL_TEST', 'days' => 4, 'badge' => 'WRITING', 'color' => [196, 127, 44],
            'sections' => [[
                'skill' => 'WRITING', 'duration' => 60, 'parts' => [
                    ['title' => 'Task 1', 'prompt' => 'The chart below shows the number of international students studying in three different countries between 2000 and 2020. Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.', 'groups' => [$this->grp('You should spend about 20 minutes on this task.', 'WRITING_TASK', [])]],
                    ['title' => 'Task 2', 'prompt' => 'In many countries, plastic bags are still widely used despite growing environmental concerns. Some people believe that governments should ban them completely, while others think this would cause problems for consumers. Discuss both views and give your own opinion. Write at least 250 words.', 'groups' => [$this->grp('You should spend about 40 minutes on this task.', 'WRITING_TASK', [])]],
                ],
            ]],
        ];
    }

    // ── SPEAKING PRACTICE ──
    private function speakingParts(int $variant): array
    {
        return [
            ['title' => 'Part 1: Introduction and Interview', 'groups' => [
                $this->grp('Answer the questions about yourself.', 'SPEAKING_QUESTION', [
                    $this->q(1, 'Do you work or are you a student?'),
                    $this->q(2, 'What do you like to do in your free time?'),
                    $this->q(3, 'How often do you use public transport?'),
                    $this->q(4, 'What kind of food do you enjoy most?'),
                ]),
            ]],
            ['title' => 'Part 2: Long Turn', 'cue' => ['topic' => 'Describe a skill you would like to learn.', 'points' => ['what the skill is', 'why you want to learn it', 'how you would learn it', 'and explain how it could help you']], 'timing' => ['prepSeconds' => 60, 'answerSeconds' => 120], 'groups' => [
                $this->grp('You will have 1 minute to prepare and then speak for 1–2 minutes.', 'SPEAKING_QUESTION', [
                    $this->q(1, 'Describe a skill you would like to learn.'),
                ]),
            ]],
            ['title' => 'Part 3: Discussion', 'groups' => [
                $this->grp('Discuss the following questions.', 'SPEAKING_QUESTION', [
                    $this->q(1, 'Why do some people find it difficult to learn new skills as adults?'),
                    $this->q(2, 'How has technology changed the way people learn?'),
                    $this->q(3, 'Do you think employers should provide training for their staff? Why?'),
                ]),
            ]],
        ];
    }

    private function speakingExam(): array
    {
        return [
            'id' => 'IELTS_SPEAKING_01', 'title' => 'IELTS Speaking Practice Test 1', 'source' => 'ACTUAL_TEST', 'days' => 5, 'badge' => 'SPEAKING', 'color' => [220, 38, 38],
            'sections' => [['skill' => 'SPEAKING', 'duration' => 14, 'parts' => [
                ['title' => 'Part 1: Introduction and Interview', 'groups' => [
                    $this->grp('Answer the questions about yourself.', 'SPEAKING_QUESTION', [
                        $this->q(1, 'Where is your hometown? What do you like about it?'),
                        $this->q(2, 'Do you prefer living in a city or the countryside?'),
                        $this->q(3, 'What do you usually do on weekends?'),
                        $this->q(4, 'Is there anything you would change about your hometown?'),
                    ]),
                ]],
                ['title' => 'Part 2: Long Turn', 'cue' => ['topic' => 'Describe a book you enjoyed reading.', 'points' => ['what the book is about', 'when you read it', 'why you enjoyed it', 'and whether you would recommend it to others']], 'timing' => ['prepSeconds' => 60, 'answerSeconds' => 120], 'groups' => [
                    $this->grp('You will have 1 minute to prepare and then speak for 1–2 minutes.', 'SPEAKING_QUESTION', [
                        $this->q(1, 'Describe a book you enjoyed reading.'),
                    ]),
                ]],
                ['title' => 'Part 3: Discussion', 'groups' => [
                    $this->grp('Discuss the following questions.', 'SPEAKING_QUESTION', [
                        $this->q(1, 'How has reading habits changed in recent years?'),
                        $this->q(2, 'Do you think e-books will completely replace printed books?'),
                        $this->q(3, 'Why do some people prefer watching films instead of reading books?'),
                    ]),
                ]],
            ]]],
        ];
    }

    // ── LISTENING PRACTICE ──
    private function listeningExam(): array
    {
        return [
            'id' => 'IELTS_LISTENING_01', 'title' => 'IELTS Listening Practice Test 1', 'source' => 'ACTUAL_TEST', 'days' => 2, 'badge' => 'LISTENING', 'color' => [8, 145, 178],
            'sections' => [[
                'skill' => 'LISTENING', 'duration' => 40, 'audio_file' => 'listening-practice-01.wav', 'parts' => $this->listeningParts(2),
            ]],
        ];
    }

    private function readingExam(int $variant): array
    {
        return [
            'id' => 'IELTS_READING_0'.$variant, 'title' => 'IELTS Reading Practice Test '.$variant, 'source' => 'ACTUAL_TEST', 'days' => 6 - $variant, 'badge' => 'READING', 'color' => [5, 150, 105],
            'sections' => [['skill' => 'READING', 'duration' => 60, 'parts' => $this->readingParts($variant)]],
        ];
    }
}
