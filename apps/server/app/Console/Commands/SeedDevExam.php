<?php

namespace App\Console\Commands;

use App\Models\Exam;
use App\Models\ExamPart;
use App\Models\ExamSection;
use App\Models\Question;
use App\Models\QuestionGroup;
use App\Services\StorageService;
use App\Support\Time;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Symfony\Component\Process\Process;

/**
 * Đề mẫu KỸ THUẬT cho môi trường dev: nội dung tự viết, chỉ để chạy thử giao diện Module 1.
 * KHÔNG dùng làm đề thật — đề thật nhập qua Module 2 hoặc từ bộ đề chủ dự án cung cấp.
 */
class SeedDevExam extends Command
{
    protected $signature = 'ielts:seed-dev-exam {--id=DEV_EXAM_1}';

    protected $description = 'Tạo đề mẫu kỹ thuật (chỉ dùng khi phát triển)';

    private int $qn = 1;

    private string $id;

    public function handle(StorageService $storage): int
    {
        if (app()->environment('production')) {
            $this->error('Không chạy lệnh này ở production.');

            return self::FAILURE;
        }
        $this->id = $id = $this->option('id');
        $put = function (string $name, string $buf, string $mime) use ($storage, $id) {
            $key = "exam_media/$id/$name";
            $storage->put($key, $buf, $mime);

            return $key;
        };
        // Âm thanh Listening: tiếng "tút" 90 giây sinh bằng ffmpeg (chỉ để thử trình phát). Thiếu ffmpeg thì bỏ qua.
        $audio = '';
        try {
            $p = new Process(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=330:duration=90', '-f', 'mp3', 'pipe:1']);
            $p->run();
            $audio = $p->isSuccessful() ? $p->getOutput() : '';
        } catch (\Throwable) {
            $audio = '';
        }

        DB::transaction(function () use ($put, $id, $audio) {
            Exam::query()->where('id', $id)->delete();
            $now = Time::now();
            Exam::create(['id' => $id, 'title' => 'ĐỀ MẪU KỸ THUẬT - Test 1', 'source' => 'ACTUAL_TEST', 'status' => 'PUBLISHED', 'published_at' => $now, 'created_at' => $now, 'updated_at' => $now,
                'cover_key' => $put('cover.png', file_get_contents(resource_path('dev-exam/cover.png')), 'image/png')]);
            $sec = fn ($skill, $dur, $audioKey = null) => ExamSection::create(['id' => "{$id}_$skill", 'exam_id' => $id, 'skill' => $skill, 'duration_minutes' => $dur, 'audio_key' => $audioKey]);
            $sec('LISTENING', 32, $audio !== '' ? $put('listening.mp3', $audio, 'audio/mpeg') : null);
            $sec('READING', 60);
            $sec('WRITING', 60);
            $sec('SPEAKING', 13);

            $fill = fn (array $items) => array_map(fn ($x) => ['p' => $x[0], 'k' => ['accept' => [$x[1]]], 'w' => 2], $items);
            $mcq = fn (array $items) => array_map(fn ($x) => ['p' => $x[0], 'o' => $x[1], 'k' => ['choice' => $x[2]]], $items);

            // Listening: 4 part × 10 câu
            $this->qn = 1;
            $this->part('LISTENING', 1, 'Part 1', [], [['Complete the form below. Write NO MORE THAN TWO WORDS for each answer.', 'FORM_COMPLETION', null, $fill([['Name of club:', 'river club'], ['Meeting day:', 'thursday'], ['Start time:', 'seven'], ['Place:', 'town hall'], ['Membership fee per year:', 'forty'], ['Bring:', 'water bottle'], ['Contact person:', 'anna'], ['Phone number ends in:', 'nine'], ['Parking:', 'free'], ['Website section:', 'events']])]]);
            $this->part('LISTENING', 2, 'Part 2', [], [['Choose the correct letter, A, B or C.', 'MCQ_SINGLE', null, $mcq(array_map(fn ($i) => ['Statement '.($i + 11).' about the city tour', ['A', 'B', 'C'], ['A', 'B', 'C'][$i % 3]], range(0, 9)))]]);
            $this->part('LISTENING', 3, 'Part 3', [], [['Write ONE WORD ONLY for each answer.', 'SENTENCE_COMPLETION', null, array_map(fn ($i) => ['p' => 'The students agree that topic '.($i + 1).' needs more ______.', 'k' => ['accept' => ['research']], 'w' => 1], range(0, 9))]]);
            $this->part('LISTENING', 4, 'Part 4', [], [['Write ONE WORD ONLY for each answer.', 'SENTENCE_COMPLETION', null, array_map(fn ($i) => ['p' => 'Lecture note '.($i + 1).': bees use ______ to find flowers.', 'k' => ['accept' => ['scent']], 'w' => 1], range(0, 9))]]);

            // Reading: 3 passage
            $this->qn = 1;
            $passage = fn ($t) => "$t\n\nA. Urban gardens have spread rapidly in many cities over the last two decades. Residents use small plots to grow vegetables, herbs and flowers.\n\nB. Researchers note that these gardens reduce local temperatures and support pollinating insects such as bees and butterflies.\n\nC. However, access to land remains limited, and many gardeners depend on temporary agreements with landowners.";
            foreach ([[1, 13], [2, 13], [3, 14]] as [$order, $n]) {
                $this->part('READING', $order, "Passage $order", ['passage' => $passage("Reading Passage $order: City Gardens")], [
                    ['Do the following statements agree with the information given in the passage? Write TRUE, FALSE or NOT GIVEN.', 'TFNG', null, array_map(fn ($i) => ['p' => 'Statement '.($i + 1).': urban gardens reduce local temperatures.', 'k' => ['choice' => ['TRUE', 'FALSE', 'NOT GIVEN'][$i % 3]]], range(0, 5))],
                    ['Complete the sentences. Choose NO MORE THAN TWO WORDS from the passage.', 'SENTENCE_COMPLETION', null, array_map(fn ($i) => ['p' => 'Gardens support pollinating insects such as ______ ('.($i + 1).').', 'k' => ['accept' => ['bees', 'butterflies']], 'w' => 2], range(0, $n - 7))],
                ]);
            }

            // Writing
            $this->part('WRITING', 1, 'Task 1', ['prompt' => 'The chart below shows the number of bicycle trips per day in a city between 2000 and 2020. Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.', 'imageKey' => $put('task1.png', file_get_contents(resource_path('dev-exam/task1.png')), 'image/png')], [['You should spend about 20 minutes on this task.', 'WRITING_TASK', null, []]]);
            $this->part('WRITING', 2, 'Task 2', ['prompt' => 'Some people believe that cities should invest more in public transport than in roads. To what extent do you agree or disagree? Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.'], [['You should spend about 40 minutes on this task.', 'WRITING_TASK', null, []]]);

            // Speaking
            $this->part('SPEAKING', 1, 'Part 1: Introduction and Interview', [], [['Answer the questions about yourself.', 'SPEAKING_QUESTION', null, [['n' => 1, 'p' => 'Do you work or are you a student?'], ['n' => 2, 'p' => 'What do you like to do in your free time?'], ['n' => 3, 'p' => 'How often do you use public transport?']]]], ['prepSeconds' => 0, 'answerSeconds' => 30]);
            $this->part('SPEAKING', 2, 'Part 2: Long Turn', ['cueCard' => ['topic' => 'Describe a place in your city that you enjoy visiting.', 'points' => ['where it is', 'how often you go there', 'what you do there', 'and explain why you enjoy visiting it']]], [['You will have 1 minute to prepare and then speak for 1–2 minutes.', 'SPEAKING_QUESTION', null, [['n' => 1, 'p' => 'Describe a place in your city that you enjoy visiting.']]]], ['prepSeconds' => 60, 'answerSeconds' => 120]);
            $this->part('SPEAKING', 3, 'Part 3: Discussion', [], [['Discuss the following questions.', 'SPEAKING_QUESTION', null, [['n' => 1, 'p' => 'Why do people enjoy spending time in public places?'], ['n' => 2, 'p' => 'How could cities make public spaces more attractive?']]]], ['prepSeconds' => 0, 'answerSeconds' => 45]);
        });
        $this->info("Đã tạo đề mẫu kỹ thuật $id");

        return self::SUCCESS;
    }

    /** @param list<array{0:string,1:string,2:?array,3:array}> $groups [instructions, type, options, questions] */
    private function part(string $skill, int $order, string $title, array $stimulus, array $groups, ?array $timing = null): void
    {
        $pid = "{$this->id}_{$skill[0]}$order";
        ExamPart::create(['id' => $pid, 'section_id' => "{$this->id}_$skill", 'order' => $order, 'title' => $title, 'stimulus' => (object) $stimulus, 'timing' => $timing]);
        foreach ($groups as $gi => [$instructions, $type, $options, $questions]) {
            $gid = "{$pid}_G".($gi + 1);
            QuestionGroup::create(['id' => $gid, 'part_id' => $pid, 'order' => $gi + 1, 'instructions' => $instructions, 'type' => $type, 'options' => $options]);
            foreach ($questions as $q) {
                $number = in_array($skill, ['LISTENING', 'READING'], true) ? $this->qn++ : $q['n'];
                Question::create(['id' => "{$gid}_Q$number", 'group_id' => $gid, 'number' => $number, 'prompt' => $q['p'], 'options' => $q['o'] ?? null, 'answer_key' => $q['k'] ?? null, 'word_limit' => $q['w'] ?? null]);
            }
        }
    }
}
