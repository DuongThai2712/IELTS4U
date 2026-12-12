<?php

namespace App\Console\Commands;

use App\Models\AiJob;
use App\Models\Attempt;
use App\Models\ChatMessage;
use App\Models\ChatSession;
use App\Models\Chapter;
use App\Models\Comment;
use App\Models\Content;
use App\Models\ContentEvent;
use App\Models\Course;
use App\Models\Exam;
use App\Models\ExamPart;
use App\Models\ExamSection;
use App\Models\Flashcard;
use App\Models\LearningGoal;
use App\Models\Lesson;
use App\Models\Post;
use App\Models\Question;
use App\Models\QuestionGroup;
use App\Models\SkillResult;
use App\Models\Tag;
use App\Models\Upload;
use App\Models\User;
use App\Services\Content\ContentService;
use App\Services\Exams\Scoring;
use App\Services\PasswordService;
use App\Services\Social\SocialService;
use App\Services\StorageService;
use App\Support\Crypto;
use App\Support\Time;
use Carbon\CarbonImmutable;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;

/**
 * Dữ liệu mẫu DEV xuyên suốt các module (KHÔNG phải nội dung IELTS thật).
 * Chạy lại nhiều lần an toàn: entity chính dùng id cố định, quan hệ con được xóa/tạo lại.
 */
class SeedDemoData extends Command
{
    protected $signature = 'ielts:seed-demo {--password=DemoPass123 : Mật khẩu đăng nhập chung của các tài khoản demo}';

    protected $description = 'Tạo dữ liệu mẫu dev cho toàn hệ thống (user, đề, bài làm, AI, content, khóa học, forum, social, chat, analytics)';

    /** @var array<string,User> */
    private array $users = [];

    private const EXAM_MAIN = 'DEV_EXAM_1';

    private const EXAM_EXTRA = 'DEV_EXAM_2';

    private const COURSE = 'course:academic-reading';

    public function handle(PasswordService $passwords, StorageService $storage): int
    {
        if (app()->environment('production')) {
            $this->error('Không chạy lệnh này ở production.');

            return self::FAILURE;
        }
        $password = (string) $this->option('password');
        if (strlen($password) < 8 || ! preg_match('/[A-Z]/', $password) || ! preg_match('/[a-z]/', $password) || ! preg_match('/[0-9]/', $password)) {
            $this->error('Mật khẩu demo phải có ít nhất 8 ký tự, gồm chữ hoa, chữ thường và số.');

            return self::FAILURE;
        }

        $now = Time::now();
        $hash = $passwords->hash($password);
        $this->seedUsers($hash, $now);
        $this->seedAvatars($storage, $now);
        $this->seedGoals($now);
        if (! $this->seedExams($now, $storage)) {
            return self::FAILURE;
        }
        $this->seedAttempts($now);
        $contentIds = $this->seedContents($now);
        $this->seedCourse($contentIds, $now, $storage);
        $this->seedForum($contentIds, $now);
        $this->seedSocial($now);
        $this->seedChat($now);
        $this->seedAnalytics($now);

        $this->info('Đã tạo dữ liệu demo.');
        $this->line('Tài khoản demo (mật khẩu: '.$password.'):');
        foreach ($this->users as $key => $u) {
            $this->line(sprintf('  %-12s %s (%s)', $key, $u->email, $u->role));
        }

        return self::SUCCESS;
    }

    private function id(string $key): string
    {
        return substr(hash('sha256', 'ielts4u-demo:'.$key), 0, 26);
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

    private function seedUsers(string $hash, CarbonImmutable $now): void
    {
        $defs = [
            'learner' => ['email' => 'learner@ielts4u.test', 'name' => 'Nguyễn Minh Anh', 'display' => 'Minh Anh', 'role' => 'USER', 'code' => 'DLRN01', 'bio' => 'Đang luyện IELTS Academic, mục tiêu band 7.0.'],
            'friend' => ['email' => 'friend@ielts4u.test', 'name' => 'Trần Thu Hà', 'display' => 'Thu Hà', 'role' => 'USER', 'code' => 'DFRN02', 'bio' => 'Thích Reading và từ vựng học thuật.'],
            'requester' => ['email' => 'requester@ielts4u.test', 'name' => 'Lê Quốc Bảo', 'display' => 'Quốc Bảo', 'role' => 'USER', 'code' => 'DRQS03', 'bio' => 'Mới bắt đầu ôn IELTS.'],
            'contributor' => ['email' => 'contributor@ielts4u.test', 'name' => 'Phạm Lan Hương', 'display' => 'Lan Hương', 'role' => 'CONTRIBUTOR', 'code' => 'DCTB04', 'bio' => 'Đóng góp đề và bài mẫu cho cộng đồng.'],
            'moderator' => ['email' => 'moderator@ielts4u.test', 'name' => 'Đỗ Thị Mai', 'display' => 'Mai', 'role' => 'MODERATOR', 'code' => 'DMOD05', 'bio' => 'Kiểm duyệt nội dung.'],
            'admin' => ['email' => 'admin@ielts4u.test', 'name' => 'Quản Trị Viên', 'display' => 'Admin', 'role' => 'ADMIN', 'code' => 'DADM06', 'bio' => 'Quản trị hệ thống.'],
        ];
        foreach ($defs as $key => $d) {
            $u = User::query()->where('email', $d['email'])->first();
            if (! $u) {
                $u = new User;
                $u->id = $this->id("user:$key");
                $u->created_at = $now;
            }
            $u->fill([
                'user_code' => $d['code'], 'email' => $d['email'], 'password_hash' => $hash,
                'full_name' => $d['name'], 'display_name' => $d['display'], 'birth_date' => $key === 'learner' ? '2002-04-15' : null,
                'bio' => $d['bio'], 'role' => $d['role'], 'status' => 'ACTIVE', 'token_version' => 0,
                'email_verified_at' => $now, 'locked_until' => null, 'lock_reason' => null,
                'signup_ip' => '127.0.0.1', 'flagged_signup_ip' => false,
                'last_active_at' => in_array($key, ['learner', 'friend'], true) ? $now : $now->subMinutes(45),
                'updated_at' => $now,
            ])->save();
            $this->users[$key] = $u;
        }
    }

    private function avatarPng(int $r, int $g, int $b): string
    {
        if (function_exists('imagecreatetruecolor')) {
            $im = imagecreatetruecolor(96, 96);
            if ($im !== false) {
                imagefill($im, 0, 0, imagecolorallocate($im, $r, $g, $b));
                ob_start();
                imagepng($im);
                $png = (string) ob_get_clean();
                imagedestroy($im);

                return $png;
            }
        }

        return (string) file_get_contents(resource_path('dev-exam/cover.png'));
    }

    private function seedAvatars(StorageService $storage, CarbonImmutable $now): void
    {
        $colors = ['learner' => [37, 99, 235], 'friend' => [219, 39, 119], 'contributor' => [5, 150, 105]];
        foreach ($colors as $key => [$r, $g, $b]) {
            $u = $this->u($key);
            $buf = $this->avatarPng($r, $g, $b);
            $storageKey = "avatars/demo/$key.png";
            $storage->put($storageKey, $buf, 'image/png');
            $upId = $this->id("upload:avatar:$key");
            $up = Upload::find($upId) ?? new Upload;
            $up->id = $upId;
            $up->created_at = $up->created_at ?? $now;
            $up->fill([
                'owner_id' => $u->id, 'purpose' => 'AVATAR', 'status' => 'READY', 'mime' => 'image/png', 'size' => strlen($buf),
                'storage_key' => $storageKey, 'original_name' => 'avatar.png', 'sha256' => hash('sha256', $buf), 'referenced_at' => $now,
            ])->save();
            $u->update(['avatar_key' => $storageKey, 'updated_at' => $now]);
        }
    }

    private function seedGoals(CarbonImmutable $now): void
    {
        $goals = [
            'learner' => ['target_band' => '7.0', 'exam_date' => $now->addDays(75)->format('Y-m-d'), 'current_level' => 'B1', 'priority_skills' => ['LISTENING', 'READING'], 'daily_study_minutes' => 60, 'reminder_enabled' => true, 'reminder_time' => '19:30'],
            'friend' => ['target_band' => '6.5', 'exam_date' => $now->addDays(120)->format('Y-m-d'), 'current_level' => 'B2', 'priority_skills' => ['READING', 'WRITING'], 'daily_study_minutes' => 30, 'reminder_enabled' => false, 'reminder_time' => null],
            'requester' => ['target_band' => '6.0', 'exam_date' => null, 'current_level' => 'A2', 'priority_skills' => ['LISTENING'], 'daily_study_minutes' => 30, 'reminder_enabled' => true, 'reminder_time' => '20:00'],
        ];
        foreach ($goals as $key => $g) {
            LearningGoal::updateOrCreate(['user_id' => $this->u($key)->id], $g + [
                'reminder_timezone' => 'Asia/Ho_Chi_Minh', 'updated_at' => $now,
            ]);
        }
    }

    private function seedExams(CarbonImmutable $now, StorageService $storage): bool
    {
        if (Artisan::call('ielts:seed-dev-exam', ['--id' => self::EXAM_MAIN]) !== self::SUCCESS || ! Exam::query()->where('id', self::EXAM_MAIN)->exists()) {
            $this->error('Không tạo được đề mẫu DEV_EXAM_1.');

            return false;
        }

        $coverKey = 'exam_media/'.self::EXAM_EXTRA.'/cover.png';
        $storage->put($coverKey, $this->avatarPng(14, 165, 233), 'image/png');
        Exam::query()->where('id', self::EXAM_EXTRA)->delete();
        Exam::create(['id' => self::EXAM_EXTRA, 'title' => 'ĐỀ MẪU KỸ THUẬT - Test 2 (Reading)', 'source' => 'ACTUAL_TEST', 'status' => 'PUBLISHED',
            'cover_key' => $coverKey, 'published_at' => $now->subDays(2), 'rating_sum' => 18, 'rating_count' => 4, 'created_at' => $now->subDays(3), 'updated_at' => $now->subDays(2)]);
        ExamSection::create(['id' => self::EXAM_EXTRA.'_R', 'exam_id' => self::EXAM_EXTRA, 'skill' => 'READING', 'duration_minutes' => 60]);
        ExamPart::create(['id' => self::EXAM_EXTRA.'_P1', 'section_id' => self::EXAM_EXTRA.'_R', 'order' => 1, 'title' => 'Passage 1', 'stimulus' => ['passage' => 'Urban gardens have become common in many cities. They help residents grow food and support pollinators.']]);
        QuestionGroup::create(['id' => self::EXAM_EXTRA.'_G1', 'part_id' => self::EXAM_EXTRA.'_P1', 'order' => 1, 'instructions' => 'Do the following statements agree with the information given in the passage? Write TRUE, FALSE or NOT GIVEN.', 'type' => 'TFNG']);
        $keys = ['TRUE', 'FALSE', 'NOT GIVEN', 'TRUE', 'FALSE', 'NOT GIVEN', 'TRUE', 'FALSE', 'NOT GIVEN', 'TRUE'];
        foreach ($keys as $i => $choice) {
            Question::create(['id' => self::EXAM_EXTRA."_Q".($i + 1), 'group_id' => self::EXAM_EXTRA.'_G1', 'number' => $i + 1,
                'prompt' => 'Statement '.($i + 1).': urban gardens support pollinators.', 'answer_key' => ['choice' => $choice]]);
        }

        return true;
    }

    /** @return array<int,array<string,mixed>> */
    private function partRows(string $examId): array
    {
        return DB::table('exam_parts as p')->join('exam_sections as s', 's.id', '=', 'p.section_id')
            ->where('s.exam_id', $examId)->orderBy('s.skill')->orderBy('p.order')->get(['p.id', 's.skill', 'p.order'])
            ->map(fn ($r) => (array) $r)->all();
    }

    private function partIds(array $rows, ?string $skill = null): array
    {
        return collect($rows)->when($skill, fn ($c) => $c->where('skill', $skill))->pluck('id')->values()->all();
    }

    private function partIdsBySkill(array $partIds, string $skill): array
    {
        return DB::table('exam_parts as p')->join('exam_sections as s', 's.id', '=', 'p.section_id')
            ->whereIn('p.id', $partIds)->where('s.skill', $skill)->orderBy('p.order')->pluck('p.id')->all();
    }

    private function seedAttempts(CarbonImmutable $now): void
    {
        $examId = self::EXAM_MAIN;
        $rows = $this->partRows($examId);
        $skillOrder = ['LISTENING' => 0, 'READING' => 1, 'WRITING' => 2, 'SPEAKING' => 3];
        $allParts = collect($rows)->sortBy(fn ($r) => ($skillOrder[$r['skill']] ?? 9) * 100 + (int) $r['order'])->pluck('id')->values()->all();
        $defs = [
            ['key' => 'full', 'user' => 'learner', 'days' => 6, 'mode' => 'FULL_TEST', 'skill' => null, 'status' => 'GRADED', 'parts' => $allParts, 'limit' => 13, 'skills' => ['LISTENING', 'READING', 'WRITING', 'SPEAKING'], 'wb' => 6.0, 'sb' => 6.0],
            ['key' => 'reading', 'user' => 'learner', 'days' => 3, 'mode' => 'PRACTICE', 'skill' => 'READING', 'status' => 'GRADED', 'parts' => $this->partIds($rows, 'READING'), 'limit' => 60, 'skills' => ['READING'], 'wb' => null, 'sb' => null],
            ['key' => 'writing', 'user' => 'learner', 'days' => 1, 'mode' => 'SIMULATION', 'skill' => 'WRITING', 'status' => 'GRADED', 'parts' => $this->partIds($rows, 'WRITING'), 'limit' => 60, 'skills' => ['WRITING'], 'wb' => 6.0, 'sb' => null],
            ['key' => 'reading-live', 'user' => 'learner', 'days' => 0, 'mode' => 'PRACTICE', 'skill' => 'READING', 'status' => 'IN_PROGRESS', 'parts' => $this->partIds($rows, 'READING'), 'limit' => null, 'skills' => [], 'wb' => null, 'sb' => null],
            ['key' => 'friend-listening', 'user' => 'friend', 'days' => 4, 'mode' => 'PRACTICE', 'skill' => 'LISTENING', 'status' => 'GRADED', 'parts' => $this->partIds($rows, 'LISTENING'), 'limit' => 32, 'skills' => ['LISTENING'], 'wb' => null, 'sb' => null],
        ];
        foreach ($defs as $i => $d) {
            $attemptId = $this->id('attempt:'.$d['key']);
            Attempt::withTrashedAttempts()->where('id', $attemptId)->delete();
            $started = $now->subDays($d['days'])->subHours(2 + $i);
            $graded = $d['status'] === 'GRADED';
            $submitted = $graded ? $started->addMinutes($d['limit'] ?? 45) : null;
            $a = Attempt::create([
                'id' => $attemptId, 'user_id' => $this->u($d['user'])->id, 'exam_id' => $examId, 'mode' => $d['mode'], 'skill' => $d['skill'],
                'part_ids' => $d['parts'], 'time_limit_minutes' => $d['limit'], 'status' => $d['status'],
                'current_skill' => $d['mode'] === 'FULL_TEST' ? 'SPEAKING' : $d['skill'], 'finished_skills' => $d['mode'] === 'FULL_TEST' && $graded ? ['LISTENING', 'READING', 'WRITING', 'SPEAKING'] : [],
                'started_at' => $started, 'deadline_at' => $d['status'] === 'IN_PROGRESS' ? Time::now()->addMinutes(45) : $started->addMinutes($d['limit'] ?? 45),
                'submitted_at' => $submitted, 'submitted_by' => $graded ? 'USER' : null, 'client_seq' => 4,
            ]);
            $this->seedAttemptWork($a, $d, $now);
        }
        foreach ([self::EXAM_MAIN, self::EXAM_EXTRA] as $eid) {
            Exam::query()->where('id', $eid)->update(['attempt_count' => Attempt::withTrashedAttempts()->where('exam_id', $eid)->count()]);
        }
        $this->seedExamReviews($now);
    }

    private function seedExamReviews(CarbonImmutable $now): void
    {
        $reviews = [
            [self::EXAM_MAIN, 'learner', 5, 'Đề kỹ thuật, đủ 4 kỹ năng để luyện flow.', 1],
            [self::EXAM_MAIN, 'friend', 4, 'Listening hơi nhanh, phần Reading ổn.', 2],
            [self::EXAM_MAIN, 'requester', 5, 'Mới làm nhưng giao diện dễ dùng.', 3],
            [self::EXAM_EXTRA, 'friend', 5, 'Reading passage ngắn gọn, câu hỏi rõ.', 1],
            [self::EXAM_EXTRA, 'learner', 4, 'Nên thêm giải thích đáp án.', 2],
            [self::EXAM_EXTRA, 'contributor', 5, 'Dạng TFNG bám sát đề thật.', 3],
            [self::EXAM_EXTRA, 'moderator', 4, 'Ổn để luyện kỹ thuật.', 4],
        ];
        foreach ($reviews as [$examId, $uk, $stars, $comment, $days]) {
            DB::table('exam_reviews')->updateOrInsert(['exam_id' => $examId, 'user_id' => $this->u($uk)->id], [
                'stars' => $stars, 'comment' => $comment, 'created_at' => $this->dt($now->subDays($days)), 'updated_at' => $this->dt($now->subDays($days)),
            ]);
        }
        foreach ([self::EXAM_MAIN, self::EXAM_EXTRA] as $eid) {
            $agg = DB::table('exam_reviews')->where('exam_id', $eid)->selectRaw('coalesce(sum(stars),0) s, count(*) c')->first();
            Exam::query()->where('id', $eid)->update(['rating_sum' => (int) $agg->s, 'rating_count' => (int) $agg->c]);
        }
    }

    private function seedAttemptWork(Attempt $a, array $d, CarbonImmutable $now): void
    {
        $graded = $d['status'] === 'GRADED';
        $questions = $this->questionsFor($d['parts']);
        $stats = [];
        $seenLive = 0;
        foreach ($questions as $q) {
            if (! in_array($q->skill, ['LISTENING', 'READING'], true) || ($graded && ! in_array($q->skill, $d['skills'], true))) {
                continue;
            }
            if (! $graded) {
                if ($seenLive++ >= 5) {
                    break;
                }
            }
            $wantCorrect = $graded && $this->mostlyCorrect($q);
            $value = $this->answerValue($q, $wantCorrect);
            $ok = $graded ? Scoring::isCorrect($q->type, $this->jsonArr($q->answer_key), $value, $q->word_limit === null ? null : (int) $q->word_limit) : null;
            DB::table('attempt_answers')->insert([
                'attempt_id' => $a->id, 'question_id' => $q->id, 'value' => $this->j($value), 'correct' => $ok === null ? null : ($ok ? 1 : 0), 'updated_at' => $this->dt($now->subDays($d['days'])->addMinutes(20)),
            ]);
            if ($graded) {
                $stats[$q->skill]['total'] = ($stats[$q->skill]['total'] ?? 0) + 1;
                $stats[$q->skill]['correct'] = ($stats[$q->skill]['correct'] ?? 0) + ($ok ? 1 : 0);
            }
        }

        $bands = [];
        foreach ($d['skills'] as $skill) {
            if (in_array($skill, ['LISTENING', 'READING'], true)) {
                $st = $stats[$skill] ?? ['correct' => 0, 'total' => 0];
                $band = Scoring::bandFromRaw($skill, $st['correct'], $st['total']);
                SkillResult::create(['attempt_id' => $a->id, 'skill' => $skill, 'band' => $band, 'correct' => $st['correct'], 'total' => $st['total'], 'ai_generated' => false, 'created_at' => $now]);
            } elseif ($skill === 'WRITING') {
                $band = (float) $d['wb'];
                $writingParts = $this->partIdsBySkill($d['parts'], 'WRITING');
                SkillResult::create(['attempt_id' => $a->id, 'skill' => 'WRITING', 'band' => $band, 'ai_generated' => true,
                    'feedback' => ['comment' => 'Bài viết đạt yêu cầu nhưng cần mở rộng dẫn chứng và liên kết ý rõ hơn.', 'tasks' => $this->writingTasks($writingParts)], 'created_at' => $now]);
                $this->seedWritingAnswers($a, $writingParts, $now);
                $this->seedWritingJobs($a, $writingParts, $now);
            } else {
                $band = (float) $d['sb'];
                SkillResult::create(['attempt_id' => $a->id, 'skill' => 'SPEAKING', 'band' => $band, 'ai_generated' => true,
                    'criteria' => $this->speakingCriteria($band), 'feedback' => $this->speakingFeedback($band), 'created_at' => $now]);
                $this->seedSpeakingJob($a, $now);
            }
            $bands[$skill] = $band;
        }
        if ($graded && $bands) {
            $a->update(['status' => 'GRADED', 'band_overall' => $d['mode'] === 'FULL_TEST' ? Scoring::overallBand(array_values($bands)) : array_values($bands)[0]]);
        }
    }

    /** @return array<int,object> */
    private function questionsFor(array $partIds): array
    {
        if (! $partIds) {
            return [];
        }

        return DB::table('questions as q')->join('question_groups as g', 'g.id', '=', 'q.group_id')
            ->join('exam_parts as p', 'p.id', '=', 'g.part_id')->join('exam_sections as s', 's.id', '=', 'p.section_id')
            ->whereIn('p.id', $partIds)->orderBy('s.skill')->orderBy('p.order')->orderBy('q.number')
            ->get(['q.id', 'q.number', 'q.prompt', 'q.options', 'q.answer_key', 'q.word_limit', 'g.type', 'g.instructions', 'g.options as group_options', 's.skill', 'p.order'])
            ->map(fn ($r) => (object) array_merge((array) $r, ['options' => $this->jsonArr($r->options), 'group_options' => $this->jsonArr($r->group_options), 'answer_key' => $this->jsonArr($r->answer_key)]))
            ->all();
    }

    private function jsonArr(mixed $v): ?array
    {
        if (is_array($v)) {
            return $v;
        }
        $d = json_decode((string) $v, true);

        return is_array($d) ? $d : null;
    }

    private function mostlyCorrect(object $q): bool
    {
        return ((int) $q->number * 7 + strlen($q->id)) % 10 < 8;
    }

    private function answerValue(object $q, bool $correct): mixed
    {
        $key = $q->answer_key ?? [];
        $opts = $q->options ?: ($q->group_options ?? []);
        if ($correct) {
            if (! empty($key['accept'])) {
                return $key['accept'][0];
            }

            return $key['choice'] ?? ($key['choices'][0] ?? 'answer');
        }
        if (($key['choice'] ?? null) !== null && $opts) {
            foreach ($opts as $o) {
                if (Scoring::norm((string) $o) !== Scoring::norm((string) $key['choice'])) {
                    return $o;
                }
            }
        }
        if (in_array($q->type, ['TFNG', 'YNNG'], true)) {
            return ($key['choice'] ?? '') === 'FALSE' ? 'TRUE' : 'FALSE';
        }

        return 'sample answer';
    }

    private function writingTasks(array $partIds): array
    {
        $titles = ExamPart::query()->whereIn('id', $partIds)->orderBy('order')->pluck('title', 'id');

        return collect($partIds)->map(fn ($id) => ['task_id' => $id, 'band' => $titles[$id] === 'Task 1' ? 6.0 : 6.5])->values()->all();
    }

    private function seedWritingAnswers(Attempt $a, array $partIds, CarbonImmutable $now): void
    {
        $texts = [
            'The chart compares bicycle trips in a city from 2000 to 2020. Overall, cycling increased steadily, especially after 2010. The number of trips rose from about 20 thousand to nearly 90 thousand. Commuters were the largest group throughout the period.',
            'In many countries, public transport is considered more important than roads because it reduces traffic and pollution. I agree with this view because buses and trains can carry many passengers efficiently. However, cities still need good roads for emergency services and deliveries.',
        ];
        $i = 0;
        foreach ($partIds as $pid) {
            DB::table('writing_answers')->insert([
                'attempt_id' => $a->id, 'part_id' => $pid, 'text' => $texts[$i++ % 2], 'handwriting_upload_ids' => '[]',
                'ocr_status' => 'NONE', 'ocr_text' => null, 'ocr_confidence' => null, 'updated_at' => $this->dt($now),
            ]);
        }
    }

    private function seedWritingJobs(Attempt $a, array $partIds, CarbonImmutable $now): void
    {
        $titles = ExamPart::query()->whereIn('id', $partIds)->orderBy('order')->pluck('title', 'id');
        foreach ($partIds as $pid) {
            $task1 = $titles[$pid] === 'Task 1';
            AiJob::create([
                'id' => $this->id('ai:'.$a->id.':writing:'.$pid), 'type' => 'AI_GRADE_WRITING', 'attempt_id' => $a->id, 'ref_id' => $pid,
                'status' => 'DONE', 'tries' => 1, 'model_version' => 'claude-haiku-5-5',
                'output' => [
                    'band' => $task1 ? 6.0 : 6.5,
                    'criteria' => ['task' => ['band' => $task1 ? 6.0 : 6.5, 'comment' => 'Đạt yêu cầu chính.'], 'coherence' => ['band' => 6.5, 'comment' => 'Liên kết ý khá rõ.'], 'lexical' => ['band' => 6.5, 'comment' => 'Từ vựng học thuật đủ dùng.'], 'grammar' => ['band' => 6.0, 'comment' => 'Còn vài lỗi thì và số nhiều.']],
                    'word_count' => $task1 ? 168 : 262,
                    'strengths' => ['Mở bài nêu rõ xu hướng chính', 'Có so sánh số liệu theo thời gian'],
                    'improvements' => ['Thêm ví dụ cụ thể cho luận điểm'],
                    'suggestions' => ['Dùng "however" để nối ý đối lập rõ hơn', 'Kiểm tra lại thì của động từ trong câu phức'],
                ],
                'usage' => ['input_tokens' => 1450, 'output_tokens' => 420], 'error' => null, 'created_at' => $now, 'finished_at' => $now->addSeconds(18),
            ]);
        }
    }

    private function seedSpeakingJob(Attempt $a, CarbonImmutable $now): void
    {
        AiJob::create([
            'id' => $this->id('ai:'.$a->id.':speaking'), 'type' => 'AI_GRADE_SPEAKING', 'attempt_id' => $a->id, 'ref_id' => null,
            'status' => 'DONE', 'tries' => 1, 'model_version' => 'claude-haiku-5-5',
            'output' => [
                'band' => 6.0, 'criteria' => $this->speakingCriteria(6.0),
                'per_part' => [['part' => 1, 'band' => 6.5, 'comment' => 'Trả lời tự nhiên, đủ ý.'], ['part' => 2, 'band' => 5.5, 'comment' => 'Long turn còn ngắn, thiếu chi tiết.'], ['part' => 3, 'band' => 6.0, 'comment' => 'Thảo luận ổn nhưng ít ví dụ.']],
                'comment' => 'Phát âm được ước lượng từ transcript; Part 2 cần nói đủ 2 phút.',
                'strengths' => ['Part 1 trôi chảy'], 'improvements' => ['Part 2 cần cấu trúc ý rõ hơn'], 'suggestions' => ['Luyện nói đủ thời lượng trước khi vào thi'],
            ],
            'usage' => ['input_tokens' => 980, 'output_tokens' => 260], 'error' => null, 'created_at' => $now, 'finished_at' => $now->addSeconds(24),
        ]);
    }

    private function speakingCriteria(float $band): array
    {
        $c = ['band' => $band, 'comment' => 'Đạt mức khá, cần luyện thêm độ dài câu trả lời.'];

        return ['fluency' => $c, 'lexical' => ['band' => $band + 0.5, 'comment' => 'Từ vựng đủ cho chủ đề quen.'], 'grammar' => $c, 'pronunciation' => ['band' => $band - 0.5, 'comment' => 'Ước lượng từ độ tin cậy nhận dạng giọng nói.']];
    }

    private function speakingFeedback(float $band): array
    {
        return ['per_part' => [['part' => 1, 'band' => $band + 0.5, 'comment' => 'Tốt'], ['part' => 2, 'band' => $band - 0.5, 'comment' => 'Cần dài hơn'], ['part' => 3, 'band' => $band, 'comment' => 'Ổn']],
            'comment' => 'Speaking cần nói đủ giờ và mở rộng ý.', 'strengths' => ['Part 1 tự nhiên'], 'improvements' => ['Part 2 thiếu chi tiết'], 'suggestions' => ['Luyện cue card 1 phút chuẩn bị']];
    }

    /** @param array<string,string> $contentIds */
    private function seedContents(CarbonImmutable $now): array
    {
        $ids = [];
        $base = [
            'question-pending' => ['type' => 'QUESTION', 'author' => 'contributor', 'title' => 'Câu hỏi TFNG về đô thị xanh', 'skills' => ['READING'], 'status' => 'PENDING', 'body' => null, 'sc' => $this->questionSc(), 'notes' => 'Đã soạn đủ câu, chờ kiểm duyệt.'],
            'sample-approved' => ['type' => 'SAMPLE_ANSWER', 'author' => 'contributor', 'title' => 'Bài mẫu Writing Task 2 band 7.0', 'skills' => ['WRITING'], 'status' => 'APPROVED', 'body' => "In many countries, public transport is more important than roads.\n\nThis essay argues that cities should invest in buses and trains first because they reduce congestion and pollution.", 'sc' => null, 'notes' => null],
            'question-approved' => ['type' => 'QUESTION', 'author' => 'moderator', 'title' => 'Bộ câu hỏi Sentence Completion', 'skills' => ['READING', 'LISTENING'], 'status' => 'APPROVED', 'body' => null, 'sc' => $this->questionSc('SENTENCE_COMPLETION'), 'notes' => 'Dùng lại trong bài tập khóa học.'],
            'question-rejected' => ['type' => 'QUESTION', 'author' => 'contributor', 'title' => 'Câu hỏi Matching chưa rõ đáp án', 'skills' => ['READING'], 'status' => 'REJECTED', 'body' => null, 'sc' => $this->questionSc(), 'notes' => null],
            'exam-draft' => ['type' => 'EXAM', 'author' => 'contributor', 'title' => 'Đề Listening Part 1 nháp', 'skills' => ['LISTENING'], 'status' => 'DRAFT', 'body' => null, 'sc' => null, 'notes' => 'Chưa có audio, đang soạn.'],
            'course-content' => ['type' => 'COURSE', 'author' => 'contributor', 'title' => 'Khóa học Academic Reading nền tảng', 'skills' => ['READING', 'WRITING'], 'status' => 'APPROVED', 'body' => 'Khóa học ngắn cho người mới bắt đầu Academic Reading.', 'sc' => null, 'notes' => null],
            'post-content' => ['type' => 'POST', 'author' => 'contributor', 'title' => 'Mẹo làm dạng TFNG trong Reading', 'skills' => ['READING'], 'status' => 'APPROVED', 'body' => "Mẹo TFNG:\n\n- Đọc câu hỏi trước.\n- Tìm keyword rồi paraphrase.\n- NOT GIVEN khi bài không nói rõ.", 'sc' => null, 'notes' => null],
        ];
        foreach ($base as $key => $d) {
            $cid = $this->id("content:$key");
            $ids[$key] = $cid;
            Content::query()->where('id', $cid)->delete();
            $author = $this->u($d['author']);
            $submitted = in_array($d['status'], ['PENDING', 'APPROVED', 'REJECTED'], true) ? $now->subDays(2) : null;
            $reviewed = in_array($d['status'], ['APPROVED', 'REJECTED'], true) ? $now->subDay() : null;
            Content::create([
                'id' => $cid, 'type' => $d['type'], 'author_id' => $author->id, 'author_role' => $author->role,
                'title' => $d['title'], 'skills' => $d['skills'], 'description' => $d['notes'], 'body' => $d['body'],
                'attachment_upload_ids' => [], 'reviewer_notes' => $d['status'] === 'REJECTED' ? 'Đáp án câu 2 chưa khớp với passage.' : null, 'structured_content' => $d['sc'],
                'copyright_confirmed' => true, 'status' => $d['status'], 'submitted_at' => $submitted,
                'reviewed_by' => $reviewed ? $this->u('admin')->id : null, 'reviewed_at' => $reviewed,
                'reject_reason_code' => $d['status'] === 'REJECTED' ? 'WRONG_ANSWER' : null,
                'reject_comment' => $d['status'] === 'REJECTED' ? 'Đáp án câu 2 chưa khớp với passage, vui lòng kiểm tra lại.' : null,
                'usage_count' => $key === 'question-approved' ? 2 : 0, 'version' => 2, 'created_at' => $now->subDays(3), 'updated_at' => $now->subDay(),
            ]);
            foreach (['CREATED' => $now->subDays(3), 'SUBMITTED' => $submitted] as $action => $at) {
                if ($at) {
                    ContentEvent::create(['id' => Crypto::newId(), 'content_id' => $cid, 'actor_id' => $author->id, 'action' => $action, 'created_at' => $at]);
                }
            }
            if ($reviewed) {
                ContentEvent::create(['id' => Crypto::newId(), 'content_id' => $cid, 'actor_id' => $this->u('admin')->id,
                    'action' => $d['status'] === 'APPROVED' ? 'APPROVED' : 'REJECTED', 'details' => $d['status'] === 'REJECTED' ? ['reason_code' => 'WRONG_ANSWER'] : null, 'created_at' => $reviewed]);
            }
        }
        $tagMap = [
            'IELTS' => [$ids['sample-approved'], $ids['question-approved'], $ids['course-content']],
            'Reading' => [$ids['question-pending'], $ids['question-approved'], $ids['post-content']],
            'Writing' => [$ids['sample-approved']],
        ];
        foreach ($tagMap as $tag => $cids) {
            $tagRow = Tag::query()->firstOrCreate(['name' => $tag], ['id' => Crypto::newId(), 'created_at' => $now]);
            $tagId = $tagRow->id;
            foreach ($cids as $cid) {
                DB::table('content_tag')->updateOrInsert(['content_id' => $cid, 'tag_id' => $tagId]);
            }
        }

        return $ids;
    }

    private function questionSc(string $type = 'TFNG'): ?array
    {
        return ['source' => 'ACTUAL_TEST', 'sections' => [['skill' => 'READING', 'parts' => [['order' => 1, 'title' => 'Passage', 'stimulus' => ['passage' => 'Text'],
            'groups' => [['instructions' => 'Choose the correct answer.', 'type' => $type, 'questions' => [
                ['number' => 1, 'prompt' => 'Statement 1', 'answer_key' => $type === 'TFNG' ? ['choice' => 'TRUE'] : ['accept' => ['answer']]],
                ['number' => 2, 'prompt' => 'Statement 2', 'answer_key' => $type === 'TFNG' ? ['choice' => 'FALSE'] : ['accept' => ['result']]],
            ]]]]]]]];
    }

    /** @param array<string,string> $contentIds */
    private function seedCourse(array $contentIds, CarbonImmutable $now, StorageService $storage): void
    {
        $courseId = $this->id(self::COURSE);
        $coverKey = 'courses/demo/academic-reading.png';
        $storage->put($coverKey, $this->avatarPng(14, 165, 233), 'image/png');
        Course::query()->where('id', $courseId)->delete();
        Course::create([
            'id' => $courseId, 'author_id' => $this->u('contributor')->id, 'title' => 'Academic Reading nền tảng', 'short_description' => 'Chiến lược đọc nhanh và từ vựng học thuật cho người mới.',
            'description' => "Khóa học ngắn giúp bạn:\n\n- Skimming và scanning passage.\n- Nhận diện dạng câu hỏi.\n- Học 20 từ vựng Academic thường gặp.",
            'learn_points' => ['Đọc lướt tìm ý chính', 'Xử lý dạng TFNG/Sentence Completion', 'Mở rộng Academic Word List'],
            'level' => 'BEGINNER', 'skills' => ['READING', 'WRITING'], 'cover_key' => $coverKey, 'status' => 'PUBLISHED', 'published_at' => $now->subDays(5),
            'enroll_count' => 2, 'rating_sum' => 9, 'rating_count' => 2, 'created_at' => $now->subDays(7), 'updated_at' => $now->subDays(5),
        ]);
        Course::query()->where('id', $courseId)->update(['content_id' => $contentIds['course-content']]);
        Content::query()->where('id', $contentIds['course-content'])->update(['course_id' => $courseId, 'updated_at' => $this->dt($now)]);

        $chapters = [];
        foreach ([['Chiến lược đọc hiểu', 1], ['Từ vựng học thuật', 2]] as [$title, $order]) {
            $cid = $this->id("chapter:$order");
            Chapter::create(['id' => $cid, 'course_id' => $courseId, 'order' => $order, 'title' => $title]);
            $chapters[$order] = $cid;
        }
        $lessons = [];
        $lessonDefs = [
            ['chapter' => 1, 'order' => 1, 'type' => 'READING', 'title' => 'Skimming & Scanning trong Reading', 'minutes' => 8],
            ['chapter' => 1, 'order' => 2, 'type' => 'EXERCISE', 'title' => 'Bài tập nhận diện dạng câu hỏi', 'minutes' => null],
            ['chapter' => 1, 'order' => 3, 'type' => 'FLASHCARD_SET', 'title' => 'Bộ thẻ Academic Word List 1', 'minutes' => null],
            ['chapter' => 2, 'order' => 1, 'type' => 'READING', 'title' => 'Ghi chú từ vựng chủ đề môi trường', 'minutes' => 6],
            ['chapter' => 2, 'order' => 2, 'type' => 'FLASHCARD_SET', 'title' => 'Phrasal verbs thông dụng', 'minutes' => null],
        ];
        foreach ($lessonDefs as $i => $d) {
            $lid = $this->id('lesson:'.($i + 1));
            $lessons[$i + 1] = $lid;
            Lesson::create([
                'id' => $lid, 'chapter_id' => $chapters[$d['chapter']], 'order' => $d['order'], 'title' => $d['title'], 'type' => $d['type'],
                'description' => 'Bài học mẫu dành cho dev.', 'body_markdown' => $d['type'] === 'READING' ? "**Mục tiêu:** đọc nhanh và tìm keyword.\n\nSkimming = đọc lướt ý chính. Scanning = tìm thông tin cụ thể." : null,
                'body_html' => $d['type'] === 'READING' ? ContentService::markdown("**Mục tiêu:** đọc nhanh và tìm keyword.\n\nSkimming = đọc lướt ý chính. Scanning = tìm thông tin cụ thể.") : null,
                'reading_minutes' => $d['minutes'], 'video_id' => null, 'subtitle_upload_id' => null, 'duration_seconds' => null,
                'attachment_upload_ids' => [], 'exercise' => $d['type'] === 'EXERCISE' ? [
                    'questions' => [
                        ['id' => 'q1', 'type' => 'TFNG', 'prompt' => 'The passage mainly discusses urban transport.', 'answer_key' => ['choice' => 'FALSE'], 'explanation' => 'Bài nói về gardens, không phải transport.'],
                        ['id' => 'q2', 'type' => 'MCQ_SINGLE', 'prompt' => 'What do urban gardens support?', 'options' => ['Pollinators', 'Traffic', 'Parking'], 'answer_key' => ['choice' => 'Pollinators'], 'explanation' => 'Bài có nhắc pollinating insects.'],
                        ['id' => 'q3', 'type' => 'SENTENCE_COMPLETION', 'prompt' => 'Residents use small plots to grow vegetables, herbs and ______.', 'word_limit' => 1, 'answer_key' => ['accept' => ['flowers']], 'explanation' => 'Đáp án nằm trong đoạn A.'],
                    ], 'library_ids' => [$contentIds['question-approved'], $contentIds['sample-approved']],
                ] : null,
                'updated_at' => $now,
            ]);
        }
        $cards = [
            ['ambiguous', '/ˈæm.bɪ.ɡjuːəs/', '(adj.)', 'Không rõ ràng, có nhiều cách hiểu', 'The answer was ambiguous.', ['unclear', 'vague']],
            ['mitigate', '/ˈmɪt.ɪ.ɡeɪt/', '(v.)', 'Giảm nhẹ, làm giảm tác động', 'Planting trees mitigates pollution.', ['reduce', 'alleviate']],
            ['ubiquitous', '/juːˈbɪk.wɪ.təs/', '(adj.)', 'Có mặt khắp nơi', 'Smartphones are ubiquitous.', ['common', 'widespread']],
            ['compelling', '/kəmˈpel.ɪŋ/', '(adj.)', 'Thuyết phục, hấp dẫn', 'A compelling argument.', ['convincing', 'persuasive']],
            ['scrutinize', '/ˈskruː.tɪ.naɪz/', '(v.)', 'Xem xét kỹ', 'Scrutinize the data carefully.', ['examine', 'inspect']],
            ['deteriorate', '/dɪˈtɪə.ri.ə.reɪt/', '(v.)', 'Xấu đi, suy giảm', 'Air quality deteriorated.', ['worsen', 'decline']],
        ];
        foreach ($cards as $i => [$front, $phon, $pos, $back, $ex, $syn]) {
            Flashcard::create(['id' => $this->id('card:'.($i + 1)), 'lesson_id' => $lessons[3], 'order' => $i + 1, 'front' => "$front $pos", 'phonetic' => $phon, 'back' => "$back — $front", 'example' => $ex, 'synonyms' => $syn, 'audio_upload_id' => null]);
        }
        $phrases = [['look into', '(v.p.)', 'Điều tra, xem xét', 'We will look into the issue.', ['investigate', 'examine']], ['carry out', '(v.p.)', 'Tiến hành', 'Carry out the survey.', ['conduct', 'perform']], ['point out', '(v.p.)', 'Chỉ ra', 'She pointed out the error.', ['indicate', 'mention']], ['come across', '(v.p.)', 'Tình cờ gặp', 'I came across an old book.', ['find', 'encounter']]];
        foreach ($phrases as $i => [$front, $pos, $back, $ex, $syn]) {
            Flashcard::create(['id' => $this->id('phrase:'.($i + 1)), 'lesson_id' => $lessons[5], 'order' => $i + 1, 'front' => "$front $pos", 'phonetic' => null, 'back' => $back, 'example' => $ex, 'synonyms' => $syn, 'audio_upload_id' => null]);
        }

        foreach ([['learner', $lessons[1], true], ['learner', $lessons[2], true], ['learner', $lessons[3], false], ['friend', $lessons[1], true], ['friend', $lessons[3], true]] as [$uk, $lid, $done]) {
            DB::table('enrollments')->updateOrInsert(['user_id' => $this->u($uk)->id, 'course_id' => $courseId], [
                'created_at' => $this->dt($now->subDays(6)), 'last_lesson_id' => $lid, 'last_lesson_at' => $this->dt($now->subDays(2)),
            ]);
            if ($done) {
                DB::table('lesson_progress')->updateOrInsert(['user_id' => $this->u($uk)->id, 'lesson_id' => $lid], ['completed_at' => $this->dt($now->subDays(2)), 'updated_at' => $this->dt($now->subDays(2))]);
            } else {
                DB::table('lesson_progress')->updateOrInsert(['user_id' => $this->u($uk)->id, 'lesson_id' => $lid], ['completed_at' => null, 'position_seconds' => 95, 'updated_at' => $this->dt($now)]);
            }
        }
        DB::table('enrollments')->where(['user_id' => $this->u('friend')->id, 'course_id' => $courseId])->update(['last_lesson_id' => $lessons[4], 'last_lesson_at' => $this->dt($now->subDay())]);
        DB::table('lesson_progress')->updateOrInsert(['user_id' => $this->u('friend')->id, 'lesson_id' => $lessons[4]], ['completed_at' => null, 'position_seconds' => 40, 'updated_at' => $this->dt($now)]);
        DB::table('course_reviews')->updateOrInsert(['course_id' => $courseId, 'user_id' => $this->u('learner')->id], ['stars' => 5, 'comment' => 'Bài học ngắn gọn, flashcard rất hữu ích.', 'featured' => true, 'created_at' => $this->dt($now->subDay()), 'updated_at' => $this->dt($now->subDay())]);
        DB::table('course_reviews')->updateOrInsert(['course_id' => $courseId, 'user_id' => $this->u('friend')->id], ['stars' => 4, 'comment' => 'Muốn thêm bài Listening.', 'featured' => false, 'created_at' => $this->dt($now->subDays(2)), 'updated_at' => $this->dt($now->subDays(2))]);
        foreach ([['learner', 0, 2], ['learner', 1, 5], ['friend', 0, 1]] as [$uk, $ci, $rep]) {
            DB::table('flashcard_reviews')->updateOrInsert(['user_id' => $this->u($uk)->id, 'card_id' => $this->id('card:'.($ci + 1))], [
                'ease' => 2.5, 'interval_days' => $rep, 'repetitions' => $rep, 'due_at' => $this->dt($now->addDays($ci === 0 ? -1 : 2)), 'reviewed_at' => $this->dt($now->subDays(1)),
            ]);
        }
    }

    /** @param array<string,string> $contentIds */
    private function seedForum(array $contentIds, CarbonImmutable $now): void
    {
        $postIds = [$this->id('post:1'), $this->id('post:2'), $this->id('post:3'), $this->id('post:4')];
        $commentIds = [$this->id('comment:1'), $this->id('comment:2'), $this->id('comment:3'), $this->id('comment:4'), $this->id('comment:5')];
        $allTargets = array_merge($postIds, $commentIds, array_values($contentIds));
        DB::table('likes')->whereIn('target_id', $allTargets)->delete();
        DB::table('reports')->whereIn('target_id', $allTargets)->delete();
        Post::query()->whereIn('id', $postIds)->delete();
        Comment::query()->whereIn('id', $commentIds)->delete();

        $posts = [
            ['key' => 1, 'author' => 'contributor', 'category' => 'TIP', 'title' => 'Mẹo làm dạng TFNG trong Reading', 'pinned' => true, 'views' => 184, 'likes' => 12,
                'body' => "Mẹo TFNG:\n\n- Đọc câu hỏi trước, gạch keyword.\n- Tìm vị trí paraphrase trong passage.\n- NOT GIVEN chỉ khi bài không đề cập hoặc mâu thuẫn một phần.\n\n#Reading #TFNG"],
            ['key' => 2, 'author' => 'friend', 'category' => 'DISCUSSION', 'title' => 'Part 2 Speaking nên chuẩn bị cue card thế nào?', 'pinned' => false, 'views' => 96, 'likes' => 8,
                'body' => "Mình thường viết dàn ý 4 gạch đầu dòng trong 1 phút chuẩn bị rồi nói theo. Các bạn chuẩn bị thế nào?\n\n#Speaking"],
            ['key' => 3, 'author' => 'moderator', 'category' => 'ANNOUNCEMENT', 'title' => 'Cập nhật thư viện đề mẫu kỹ thuật', 'pinned' => false, 'views' => 210, 'likes' => 15,
                'body' => "Đã thêm đề mẫu kỹ thuật DEV_EXAM_1 và DEV_EXAM_2 để mọi người thử luồng thi. Đây là dữ liệu dev, không phải đề thật.\n\n#ThôngBáo"],
            ['key' => 4, 'author' => 'learner', 'category' => 'NEWS', 'title' => 'Từ vựng hay gặp trong Academic Reading', 'pinned' => false, 'views' => 54, 'likes' => 5,
                'body' => "Mình tổng hợp 10 từ hay gặp: ambiguous, mitigate, ubiquitous, compelling, scrutinize…\n\n#TừVựng"],
        ];
        foreach ($posts as $i => $p) {
            $pid = $postIds[$i];
            $body = $p['body'];
            Post::create([
                'id' => $pid, 'author_id' => $this->u($p['author'])->id, 'content_id' => $p['author'] === 'contributor' && $p['key'] === 1 ? $contentIds['post-content'] : null,
                'category' => $p['category'], 'title' => $p['title'], 'body_markdown' => $body, 'body_html' => ContentService::markdown($body),
                'cover_upload_id' => null, 'status' => 'PUBLISHED', 'publish_at' => $now->subDays(3 - $i), 'pinned' => $p['pinned'], 'comments_locked' => false,
                'like_count' => $p['likes'], 'comment_count' => 0, 'view_count' => $p['views'], 'created_at' => $now->subDays(4 - $i), 'updated_at' => $now->subDays(1),
            ]);
        }
        Content::query()->where('id', $contentIds['post-content'])->update(['post_id' => $postIds[0], 'updated_at' => $this->dt($now)]);

        $comments = [
            ['id' => $commentIds[0], 'post' => 0, 'author' => 'friend', 'parent' => null, 'body' => 'Bài này hữu ích, mình hay nhầm NOT GIVEN với FALSE.', 'likes' => 3, 'days' => 2],
            ['id' => $commentIds[1], 'post' => 0, 'author' => 'learner', 'parent' => $commentIds[0], 'body' => 'Đúng rồi, FALSE là có thông tin trái ngược.', 'likes' => 1, 'days' => 2],
            ['id' => $commentIds[2], 'post' => 1, 'author' => 'learner', 'parent' => null, 'body' => 'Mình viết 4 ý rồi luyện nói thành tiếng 2 lần.', 'likes' => 2, 'days' => 1],
            ['id' => $commentIds[3], 'post' => 1, 'author' => 'requester', 'parent' => $commentIds[2], 'body' => 'Cho mình hỏi nên viết dàn ý bằng tiếng Việt hay tiếng Anh?', 'likes' => 0, 'days' => 1],
            ['id' => $commentIds[4], 'post' => 3, 'author' => 'contributor', 'parent' => null, 'body' => 'Bổ sung thêm collocate cho mỗi từ nhé.', 'likes' => 1, 'days' => 0],
        ];
        foreach ($comments as $c) {
            Comment::create(['id' => $c['id'], 'post_id' => $postIds[$c['post']], 'author_id' => $this->u($c['author'])->id, 'parent_id' => $c['parent'],
                'body' => $c['body'], 'like_count' => $c['likes'], 'reply_count' => 0, 'created_at' => $now->subDays($c['days'])->subHours(3)]);
        }
        foreach ($comments as $c) {
            if ($c['parent']) {
                Comment::query()->where('id', $c['parent'])->increment('reply_count');
            }
        }
        foreach ($postIds as $pid) {
            Post::query()->where('id', $pid)->update(['comment_count' => Comment::query()->where('post_id', $pid)->count()]);
        }
        $likePairs = [
            ['learner', 'POST', $postIds[0]], ['friend', 'POST', $postIds[0]], ['requester', 'POST', $postIds[0]], ['admin', 'POST', $postIds[0]], ['moderator', 'POST', $postIds[0]], ['contributor', 'POST', $postIds[0]],
            ['learner', 'POST', $postIds[1]], ['friend', 'POST', $postIds[1]], ['contributor', 'POST', $postIds[1]], ['admin', 'POST', $postIds[1]], ['requester', 'POST', $postIds[1]], ['moderator', 'POST', $postIds[1]],
            ['admin', 'POST', $postIds[2]], ['moderator', 'POST', $postIds[2]], ['contributor', 'POST', $postIds[2]], ['friend', 'POST', $postIds[2]],
            ['learner', 'POST', $postIds[3]], ['friend', 'POST', $postIds[3]], ['admin', 'POST', $postIds[3]],
            ['contributor', 'COMMENT', $commentIds[0]], ['friend', 'COMMENT', $commentIds[0]], ['learner', 'COMMENT', $commentIds[1]], ['requester', 'COMMENT', $commentIds[1]],
            ['learner', 'COMMENT', $commentIds[2]], ['friend', 'COMMENT', $commentIds[3]], ['learner', 'COMMENT', $commentIds[4]], ['admin', 'COMMENT', $commentIds[4]],
        ];
        foreach ($likePairs as [$uk, $type, $tid]) {
            DB::table('likes')->updateOrInsert(['user_id' => $this->u($uk)->id, 'target_type' => $type, 'target_id' => $tid], ['created_at' => $this->dt($now->subDays(1))]);
        }
        Post::query()->whereIn('id', $postIds)->get()->each(function (Post $p) {
            $p->update(['like_count' => DB::table('likes')->where(['target_type' => 'POST', 'target_id' => $p->id])->count()]);
        });
        Comment::query()->whereIn('id', $commentIds)->get()->each(function (Comment $c) {
            $c->update(['like_count' => DB::table('likes')->where(['target_type' => 'COMMENT', 'target_id' => $c->id])->count()]);
        });

        DB::table('reports')->updateOrInsert(['reporter_id' => $this->u('learner')->id, 'target_type' => 'POST', 'target_id' => $postIds[1]], [
            'id' => $this->id('report:post-speaking'), 'target_owner_id' => $this->u('friend')->id, 'target_title' => 'Part 2 Speaking nên chuẩn bị cue card thế nào?', 'reason_code' => 'SPAM_HARASSMENT', 'detail' => 'Nội dung demo để kiểm tra hàng chờ báo cáo.',
            'status' => 'OPEN', 'resolved_action' => null, 'resolved_by' => null, 'resolution_note' => null, 'resolved_at' => null, 'created_at' => $this->dt($now->subHours(5)),
        ]);
        DB::table('reports')->updateOrInsert(['reporter_id' => $this->u('requester')->id, 'target_type' => 'COMMENT', 'target_id' => $commentIds[4]], [
            'id' => $this->id('report:comment-vocab'), 'target_owner_id' => $this->u('contributor')->id, 'target_title' => null, 'reason_code' => 'OTHER', 'detail' => 'Báo cáo đã xử lý mẫu.',
            'status' => 'RESOLVED', 'resolved_action' => 'DISMISS', 'resolved_by' => $this->u('moderator')->id, 'resolution_note' => 'Không vi phạm.', 'resolved_at' => $this->dt($now->subHours(2)), 'created_at' => $this->dt($now->subDays(1)),
        ]);
    }

    private function seedSocial(CarbonImmutable $now): void
    {
        $userIds = array_map(fn ($k) => $this->u($k)->id, array_keys($this->users));
        DB::table('friend_requests')->where(function ($q) use ($userIds) {
            $q->whereIn('from_id', $userIds)->orWhereIn('to_id', $userIds);
        })->delete();
        DB::table('friendships')->where(function ($q) use ($userIds) {
            $q->whereIn('user_a', $userIds)->orWhereIn('user_b', $userIds);
        })->delete();
        DB::table('notifications')->whereIn('user_id', $userIds)->delete();

        [$a, $b] = SocialService::pair($this->u('learner')->id, $this->u('friend')->id);
        DB::table('friendships')->updateOrInsert(['user_a' => $a, 'user_b' => $b], ['created_at' => $this->dt($now->subDays(8))]);
        $rid = $this->id('friend-request:pending');
        DB::table('friend_requests')->updateOrInsert(['id' => $rid], [
            'from_id' => $this->u('requester')->id, 'to_id' => $this->u('learner')->id, 'status' => 'PENDING',
            'created_at' => $this->dt($now->subHours(6)), 'responded_at' => null,
        ]);

        [$ca, $cb] = SocialService::pair($this->u('learner')->id, $this->u('friend')->id);
        $convId = $this->id('conversation:learner-friend');
        DB::table('conversations')->where('id', $convId)->delete();
        DB::table('conversations')->where(['user_a' => $ca, 'user_b' => $cb])->delete();
        DB::table('conversations')->insert(['id' => $convId, 'user_a' => $ca, 'user_b' => $cb, 'last_message_id' => null, 'last_message_at' => null, 'created_at' => $this->dt($now->subDays(2))]);
        $msgs = [
            ['sender' => 'friend', 'body' => 'Minh Anh ơi, tối nay ôn Speaking Part 2 không?', 'minutes' => 180, 'client' => 'demo-f1'],
            ['sender' => 'learner', 'body' => 'Được, mình sẽ luyện cue card về môi trường.', 'minutes' => 175, 'client' => 'demo-l1'],
            ['sender' => 'friend', 'body' => 'Ok, mình gửi thêm 3 thẻ từ vựng Academic nhé.', 'minutes' => 30, 'client' => 'demo-f2'],
        ];
        $lastId = null;
        $lastAt = null;
        foreach ($msgs as $m) {
            $mid = Crypto::newId();
            $at = $now->subMinutes($m['minutes']);
            DB::table('messages')->insert([
                'id' => $mid, 'conversation_id' => $convId, 'sender_id' => $this->u($m['sender'])->id, 'client_message_id' => $m['client'],
                'body_enc' => Crypt::encryptString($m['body']), 'attachment_upload_id' => null, 'deleted_at' => null, 'created_at' => $this->dt($at),
            ]);
            $lastId = $mid;
            $lastAt = $at;
        }
        DB::table('conversations')->where('id', $convId)->update(['last_message_id' => $lastId, 'last_message_at' => $this->dt($lastAt)]);
        DB::table('conversation_members')->insert([
            ['conversation_id' => $convId, 'user_id' => $this->u('learner')->id, 'last_read_id' => null, 'last_read_at' => null],
            ['conversation_id' => $convId, 'user_id' => $this->u('friend')->id, 'last_read_id' => $lastId, 'last_read_at' => $this->dt($lastAt)],
        ]);
        $learnerRead = DB::table('messages')->where('conversation_id', $convId)->where('sender_id', $this->u('learner')->id)->orderByDesc('id')->value('id');
        DB::table('conversation_members')->where(['conversation_id' => $convId, 'user_id' => $this->u('learner')->id])->update(['last_read_id' => $learnerRead, 'last_read_at' => $this->dt($now->subMinutes(170))]);

        $learnerAttempt = Attempt::query()->where('user_id', $this->u('learner')->id)->where('exam_id', self::EXAM_MAIN)->where('mode', 'FULL_TEST')->first();
        $friendAttempt = Attempt::query()->where('user_id', $this->u('friend')->id)->where('exam_id', self::EXAM_MAIN)->where('mode', 'PRACTICE')->where('skill', 'LISTENING')->first();
        $learnerBand = $learnerAttempt?->band_overall;
        $friendBand = $friendAttempt ? SkillResult::query()->where(['attempt_id' => $friendAttempt->id, 'skill' => 'LISTENING'])->value('band') : null;
        $examTitle = Exam::query()->where('id', self::EXAM_MAIN)->value('title') ?? 'ĐỀ MẪU KỸ THUẬT - Test 1';
        $bandText = fn ($band) => $band === null ? 'đã chấm xong' : 'đã được chấm xong: band '.number_format((float) $band, 1);

        $bandLearner = $bandText($learnerBand);
        $bandFriend = $bandText($friendBand);
        $this->notify($this->u('learner')->id, 'FRIEND_REQUEST_RECEIVED', 'Lê Quốc Bảo đã gửi lời mời kết bạn', '/ban-be/loi-moi', $this->u('requester')->id, null, $now->subHours(6), null);
        $this->notify($this->u('learner')->id, 'ATTEMPT_GRADED', "Bài \"$examTitle\" $bandLearner", $learnerAttempt ? "/lich-su/ket-qua/{$learnerAttempt->id}/" : '/lich-su/', null, null, $now->subDays(1), null);
        $this->notify($this->u('learner')->id, 'MESSAGE_RECEIVED', 'Tin nhắn mới từ Trần Thu Hà', "/tin-nhan/$convId", $this->u('friend')->id, $convId, $now->subMinutes(30), 'Ok, mình gửi thêm 3 thẻ từ vựng Academic nhé.');
        $this->notify($this->u('contributor')->id, 'CONTENT_APPROVED', 'Nội dung "Bài mẫu Writing Task 2 band 7.0" của bạn đã được duyệt', '/dong-gop/', $this->u('admin')->id, null, $now->subDay(), null);
        $this->notify($this->u('friend')->id, 'ATTEMPT_GRADED', "Bài \"$examTitle\" $bandFriend", $friendAttempt ? "/lich-su/ket-qua/{$friendAttempt->id}/" : '/lich-su/', null, null, $now->subDays(3), null);
    }

    private function notify(string $userId, string $type, string $text, string $link, ?string $actorId, ?string $groupKey, CarbonImmutable $at, ?string $encryptedText): void
    {
        $data = ['link' => $link] + ($encryptedText !== null ? ['text_enc' => Crypt::encryptString($encryptedText)] : ['text' => $text]);
        DB::table('notifications')->insert([
            'id' => Crypto::newId(), 'user_id' => $userId, 'type' => $type, 'actor_id' => $actorId, 'group_key' => $groupKey,
            'data' => $this->j($data), 'read_at' => $type === 'MESSAGE_RECEIVED' ? null : $this->dt($at->addMinutes(10)), 'created_at' => $this->dt($at),
        ]);
    }

    private function seedChat(CarbonImmutable $now): void
    {
        $sid = $this->id('chat:learner');
        ChatSession::query()->where('id', $sid)->delete();
        ChatSession::create(['id' => $sid, 'user_id' => $this->u('learner')->id, 'title' => 'Lộ trình IELTS 6.5 trong 3 tháng', 'created_at' => $now->subDays(2)->subHours(1), 'updated_at' => $now->subDays(2)]);
        ChatMessage::query()->where('session_id', $sid)->delete();
        $msgs = [
            ['role' => 'user', 'content' => 'Mình nên bắt đầu từ kỹ năng nào để đạt band 6.5?', 'attachments' => [], 'days' => 2, 'hours' => 1],
            ['role' => 'assistant', 'content' => 'Bạn nên ưu tiên Reading và Listening trước vì có đáp án khách quan, dễ đo tiến bộ. Sau đó luyện Writing Task 2 và Speaking Part 2.', 'attachments' => [], 'usage' => ['input_tokens' => 820, 'output_tokens' => 140], 'days' => 2, 'hours' => 1],
            ['role' => 'user', 'content' => 'Có nên làm full test ngay không?', 'attachments' => [], 'days' => 2, 'hours' => 0],
            ['role' => 'assistant', 'content' => 'Nên làm 1 full test sau 2 tuần để làm quen nhịp thi, nhưng hàng ngày vẫn luyện từng kỹ năng trước.', 'attachments' => [], 'usage' => ['input_tokens' => 900, 'output_tokens' => 120], 'days' => 2, 'hours' => 0],
        ];
        foreach ($msgs as $m) {
            ChatMessage::create(['id' => Crypto::newId(), 'session_id' => $sid, 'role' => $m['role'], 'content' => $m['content'], 'attachments' => $m['attachments'], 'usage' => $m['usage'] ?? null, 'created_at' => $now->subDays($m['days'])->subHours($m['hours'])]);
        }
    }

    private function seedAnalytics(CarbonImmutable $now): void
    {
        $vn = CarbonImmutable::now('Asia/Ho_Chi_Minh');
        foreach (['learner' => 7, 'friend' => 4, 'requester' => 2] as $uk => $days) {
            for ($i = 0; $i < $days; $i++) {
                DB::table('learning_days')->insertOrIgnore(['user_id' => $this->u($uk)->id, 'day' => $vn->subDays($i)->format('Y-m-d')]);
            }
        }
        foreach (['learner' => 7, 'friend' => 4, 'requester' => 2, 'contributor' => 3, 'moderator' => 2, 'admin' => 5] as $uk => $days) {
            for ($i = 0; $i < $days; $i++) {
                DB::table('user_activity_days')->insertOrIgnore(['user_id' => $this->u($uk)->id, 'day' => $vn->subDays($i)->format('Y-m-d')]);
            }
        }
        for ($i = 0; $i < 14; $i++) {
            $start = $now->subDays($i)->subHours(9 + ($i % 8));
            DB::table('visits')->updateOrInsert(['id' => $this->id('visit:'.$i)], [
                'client_id' => substr(hash('sha256', 'ielts4u-visit:'.$i), 0, 32), 'page_views' => 3 + ($i % 7),
                'started_at' => $this->dt($start), 'last_seen_at' => $this->dt($start->addMinutes(4 + ($i % 11))),
            ]);
        }
        $audits = [
            ['actor' => 'admin', 'action' => 'CONTENT_APPROVE', 'tt' => 'content', 'target' => $this->id('content:sample-approved'), 'label' => 'Bài mẫu Writing Task 2 band 7.0', 'days' => 1],
            ['actor' => 'admin', 'action' => 'EXPORT', 'tt' => 'report', 'target' => 'reports/system', 'label' => 'Báo cáo hệ thống', 'days' => 2],
            ['actor' => 'moderator', 'action' => 'CONTENT_REJECT', 'tt' => 'content', 'target' => $this->id('content:question-rejected'), 'label' => 'Câu hỏi Matching chưa rõ đáp án', 'days' => 2],
        ];
        foreach ($audits as $a) {
            DB::table('audit_logs')->updateOrInsert(['id' => $this->id('audit:'.$a['action'].':'.$a['actor'])], [
                'actor_id' => $this->u($a['actor'])->id, 'actor_role' => $this->u($a['actor'])->role, 'action' => $a['action'],
                'target_type' => $a['tt'], 'target_id' => $a['target'], 'result' => 'SUCCESS',
                'details' => $this->j(['target_label' => $a['label']]), 'ip' => '127.0.0.1', 'user_agent' => 'IELTS4U Demo Seeder', 'created_at' => $this->dt($now->subDays($a['days'])),
            ]);
        }
    }
}
