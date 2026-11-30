<?php

namespace App\Services\Ai;

use Anthropic\Client;

/**
 * Claude Haiku 5.5 cho chấm Writing/Speaking, OCR viết tay và chatbot (quyết định của chủ dự án).
 * Đầu ra có cấu trúc qua output_config.format (JSON Schema) nên không phải đoán JSON.
 */
class ClaudeService
{
    private ?Client $c = null;

    public function model(): string
    {
        return config('ielts.ai_model');
    }

    public function fake(): bool
    {
        return (bool) config('ielts.ai_fake');
    }

    public function client(): Client
    {
        $key = config('ielts.anthropic_api_key');
        if (! $key) {
            throw new PermanentAiError('Chưa cấu hình ANTHROPIC_API_KEY');
        }

        return $this->c ??= new Client(apiKey: $key, requestOptions: ['maxRetries' => 2, 'timeout' => 120]);
    }

    private const BAND = ['type' => 'number'];

    private static function crit(): array
    {
        return ['type' => 'object', 'properties' => ['band' => self::BAND, 'comment' => ['type' => 'string']], 'required' => ['band', 'comment'], 'additionalProperties' => false];
    }

    private static function obj(array $props): array
    {
        return ['type' => 'object', 'properties' => $props, 'required' => array_keys($props), 'additionalProperties' => false];
    }

    private static function strings(): array
    {
        return ['type' => 'array', 'items' => ['type' => 'string']];
    }

    /** Gọi Claude với JSON Schema; trả [output, usage, model]. */
    private function parse(array $schema, string $system, array $content, int $maxTokens, string $effort): array
    {
        $m = $this->client()->messages->create(
            model: $this->model(),
            maxTokens: $maxTokens,
            system: $system,
            outputConfig: ['effort' => $effort, 'format' => ['type' => 'json_schema', 'schema' => $schema]],
            messages: [['role' => 'user', 'content' => $content]],
        );
        if ($m->stopReason === 'refusal') {
            throw new PermanentAiError('Mô hình từ chối xử lý nội dung này');
        }
        foreach ($m->content as $block) {
            if ($block->type === 'text') {
                $out = json_decode($block->text, true);
                if (is_array($out)) {
                    return [$out, ['input_tokens' => $m->usage->inputTokens, 'output_tokens' => $m->usage->outputTokens], $m->model];
                }
            }
        }
        throw new \RuntimeException("Không đọc được kết quả AI (stop_reason={$m->stopReason})");
    }

    private static function image(string $data, string $mime): array
    {
        return ['type' => 'image', 'source' => ['type' => 'base64', 'mediaType' => $mime, 'data' => base64_encode($data)]];
    }

    /** @param array{number:int,prompt:string,image:?array{0:string,1:string},text:string} $task */
    public function gradeWriting(array $task): array
    {
        if ($this->fake()) {
            $c = ['band' => 6.5, 'comment' => 'Giả lập'];

            return [['criteria' => ['task' => $c, 'coherence' => $c, 'lexical' => ['band' => 7, 'comment' => 'Giả lập'], 'grammar' => $c], 'word_count' => 0, 'strengths' => ['Giả lập'], 'improvements' => [], 'suggestions' => []], ['input_tokens' => 0, 'output_tokens' => 0], 'fake'];
        }
        $content = [];
        if ($task['image']) {
            $content[] = self::image(...$task['image']);
        }
        $content[] = ['type' => 'text', 'text' => "IELTS Academic Writing Task {$task['number']}.\n<task_prompt>\n{$task['prompt']}\n</task_prompt>\n".($task['image'] ? "The chart/diagram for the task is attached above.\n" : '')."<candidate_response>\n{$task['text']}\n</candidate_response>"];
        $schema = self::obj([
            'criteria' => self::obj(['task' => self::crit(), 'coherence' => self::crit(), 'lexical' => self::crit(), 'grammar' => self::crit()]),
            'word_count' => ['type' => 'integer'], 'strengths' => self::strings(), 'improvements' => self::strings(), 'suggestions' => self::strings(),
        ]);

        return $this->parse($schema, Prompts::WRITING, $content, 4000, 'medium');
    }

    public function gradeSpeaking(array $parts): array
    {
        if ($this->fake()) {
            $c = ['band' => 6, 'comment' => 'Giả lập'];

            return [['criteria' => ['fluency' => $c, 'lexical' => $c, 'grammar' => $c, 'pronunciation' => ['band' => 6.5, 'comment' => 'Giả lập']], 'per_part' => array_map(fn ($p) => ['part' => $p['order'], 'band' => 6, 'comment' => 'Giả lập'], $parts), 'comment' => 'Giả lập', 'strengths' => [], 'improvements' => [], 'suggestions' => []], ['input_tokens' => 0, 'output_tokens' => 0], 'fake'];
        }
        $e = fn ($s) => htmlspecialchars((string) $s, ENT_QUOTES);
        $body = implode("\n", array_map(fn ($p) => "<part number=\"{$p['order']}\" title=\"{$e($p['title'])}\">\n".implode("\n", array_map(
            fn ($q, $i) => '<question index="'.($i + 1)."\" seconds=\"{$q['seconds']}\" asr_confidence=\"".($q['confidence'] ?? 'n/a')."\">\n<prompt>{$q['prompt']}</prompt>\n<transcript>".($q['transcript'] ?: '(no speech)')."</transcript>\n</question>",
            $p['questions'], array_keys($p['questions']))).
            "\n</part>", $parts));
        $schema = self::obj([
            'criteria' => self::obj(['fluency' => self::crit(), 'lexical' => self::crit(), 'grammar' => self::crit(), 'pronunciation' => self::crit()]),
            'per_part' => ['type' => 'array', 'items' => self::obj(['part' => ['type' => 'integer'], 'band' => self::BAND, 'comment' => ['type' => 'string']])],
            'comment' => ['type' => 'string'], 'strengths' => self::strings(), 'improvements' => self::strings(), 'suggestions' => self::strings(),
        ]);

        return $this->parse($schema, Prompts::SPEAKING, [['type' => 'text', 'text' => $body]], 4000, 'medium');
    }

    /** @param list<array{0:string,1:string}> $images [data, mime] */
    public function ocr(array $images): array
    {
        if ($this->fake()) {
            return [['text' => 'Handwritten text from '.count($images).' page(s).', 'confidence' => 0.9], ['input_tokens' => 0, 'output_tokens' => 0], 'fake'];
        }
        $content = array_map(fn ($im) => self::image(...$im), $images);
        $content[] = ['type' => 'text', 'text' => 'Transcribe the handwritten answer on these '.count($images).' page(s).'];

        return $this->parse(self::obj(['text' => ['type' => 'string'], 'confidence' => ['type' => 'number']]), Prompts::OCR, $content, 8000, 'low');
    }
}
