<?php

namespace App\Services\Ai;

use Illuminate\Support\Facades\Http;
use RuntimeException;

/** Giọng nói → chữ giá rẻ: AssemblyAI (mặc định) hoặc Deepgram (STT_PROVIDER). Chỉ tiếng Anh. */
class SttService
{
    /** @return array{transcript:string,words:array,confidence:?float,provider:string,audio_seconds:?float} */
    public function transcribe(string $audio, string $mime): array
    {
        if (config('ielts.ai_fake')) {
            return ['transcript' => 'I usually study English in the evening.', 'words' => [['w' => 'I', 'start' => 0, 'end' => 0.2, 'conf' => 0.95]], 'confidence' => 0.95, 'provider' => 'fake', 'audio_seconds' => strlen($audio) / 16000];
        }

        return config('ielts.stt_provider') === 'deepgram' ? $this->deepgram($audio, $mime) : $this->assembly($audio);
    }

    private function assembly(string $audio): array
    {
        $key = config('ielts.assemblyai_api_key') ?: throw new PermanentAiError('Chưa cấu hình ASSEMBLYAI_API_KEY');
        $h = Http::withHeaders(['authorization' => $key])->timeout(60);
        $up = $h->withBody($audio, 'application/octet-stream')->post('https://api.assemblyai.com/v2/upload');
        if (! $up->ok()) {
            throw new RuntimeException('AssemblyAI upload '.$up->status());
        }
        $tr = Http::withHeaders(['authorization' => $key])->post('https://api.assemblyai.com/v2/transcript', ['audio_url' => $up->json('upload_url'), 'language_code' => 'en', 'punctuate' => true, 'format_text' => true, 'disfluencies' => true]);
        if (! $tr->ok()) {
            throw new RuntimeException('AssemblyAI transcript '.$tr->status());
        }
        $id = $tr->json('id');
        for ($i = 0; $i < 120; $i++) {
            usleep($i < 5 ? 1_000_000 : 3_000_000);
            $j = Http::withHeaders(['authorization' => $key])->get("https://api.assemblyai.com/v2/transcript/$id")->json();
            if (($j['status'] ?? '') === 'completed') {
                return ['transcript' => $j['text'] ?? '', 'words' => array_map(fn ($w) => ['w' => $w['text'], 'start' => $w['start'] / 1000, 'end' => $w['end'] / 1000, 'conf' => $w['confidence']], $j['words'] ?? []), 'confidence' => $j['confidence'] ?? null, 'provider' => 'assemblyai', 'audio_seconds' => $j['audio_duration'] ?? null];
            }
            if (($j['status'] ?? '') === 'error') {
                throw new RuntimeException('AssemblyAI: '.($j['error'] ?? ''));
            }
        }
        throw new RuntimeException('AssemblyAI quá thời gian');
    }

    private function deepgram(string $audio, string $mime): array
    {
        $key = config('ielts.deepgram_api_key') ?: throw new PermanentAiError('Chưa cấu hình DEEPGRAM_API_KEY');
        $r = Http::withHeaders(['authorization' => "Token $key"])->timeout(120)->withBody($audio, $mime)
            ->post('https://api.deepgram.com/v1/listen?model=nova-3&language=en&smart_format=true&punctuate=true&filler_words=true');
        if (! $r->ok()) {
            throw new RuntimeException('Deepgram '.$r->status());
        }
        $alt = $r->json('results.channels.0.alternatives.0') ?? [];

        return ['transcript' => $alt['transcript'] ?? '', 'words' => array_map(fn ($w) => ['w' => $w['punctuated_word'] ?? $w['word'], 'start' => $w['start'], 'end' => $w['end'], 'conf' => $w['confidence']], $alt['words'] ?? []), 'confidence' => $alt['confidence'] ?? null, 'provider' => 'deepgram', 'audio_seconds' => $r->json('metadata.duration')];
    }
}
