import { Injectable } from '@nestjs/common';
import { config } from '../config';
import { PermanentAiError } from './claude.service';

export interface Transcript { transcript: string; words: { w: string; start: number; end: number; conf: number }[]; confidence: number | null; provider: string; audio_seconds: number | null }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Giọng nói → chữ giá rẻ: AssemblyAI (mặc định) hoặc Deepgram (STT_PROVIDER). Chỉ tiếng Anh. */
@Injectable()
export class SttService {
  async transcribe(audio: Buffer, mime: string): Promise<Transcript> {
    if (config().AI_FAKE) return { transcript: 'I usually study English in the evening.', words: [{ w: 'I', start: 0, end: 0.2, conf: 0.95 }], confidence: 0.95, provider: 'fake', audio_seconds: audio.length / 16000 };
    return config().STT_PROVIDER === 'deepgram' ? this.deepgram(audio, mime) : this.assembly(audio);
  }

  private async assembly(audio: Buffer): Promise<Transcript> {
    const key = config().ASSEMBLYAI_API_KEY;
    if (!key) throw new PermanentAiError('Chưa cấu hình ASSEMBLYAI_API_KEY');
    const H = { authorization: key };
    const up = await fetch('https://api.assemblyai.com/v2/upload', { method: 'POST', headers: { ...H, 'content-type': 'application/octet-stream' }, body: new Uint8Array(audio) });
    if (!up.ok) throw new Error(`AssemblyAI upload ${up.status}`);
    const { upload_url } = (await up.json()) as { upload_url: string };
    const tr = await fetch('https://api.assemblyai.com/v2/transcript', { method: 'POST', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify({ audio_url: upload_url, language_code: 'en', punctuate: true, format_text: true, disfluencies: true }) });
    if (!tr.ok) throw new Error(`AssemblyAI transcript ${tr.status}`);
    const { id } = (await tr.json()) as { id: string };
    for (let i = 0; i < 120; i++) {
      await sleep(i < 5 ? 1000 : 3000);
      const r = await fetch(`https://api.assemblyai.com/v2/transcript/${id}`, { headers: H });
      const j = (await r.json()) as { status: string; text?: string; error?: string; confidence?: number; audio_duration?: number; words?: { text: string; start: number; end: number; confidence: number }[] };
      if (j.status === 'completed') return { transcript: j.text ?? '', words: (j.words ?? []).map((w) => ({ w: w.text, start: w.start / 1000, end: w.end / 1000, conf: w.confidence })), confidence: j.confidence ?? null, provider: 'assemblyai', audio_seconds: j.audio_duration ?? null };
      if (j.status === 'error') throw new Error(`AssemblyAI: ${j.error}`);
    }
    throw new Error('AssemblyAI quá thời gian');
  }

  private async deepgram(audio: Buffer, mime: string): Promise<Transcript> {
    const key = config().DEEPGRAM_API_KEY;
    if (!key) throw new PermanentAiError('Chưa cấu hình DEEPGRAM_API_KEY');
    const r = await fetch('https://api.deepgram.com/v1/listen?model=nova-3&language=en&smart_format=true&punctuate=true&filler_words=true', { method: 'POST', headers: { authorization: `Token ${key}`, 'content-type': mime }, body: new Uint8Array(audio) });
    if (!r.ok) throw new Error(`Deepgram ${r.status}`);
    const j = (await r.json()) as { metadata?: { duration?: number }; results: { channels: { alternatives: { transcript: string; confidence: number; words: { word: string; punctuated_word?: string; start: number; end: number; confidence: number }[] }[] }[] } };
    const alt = j.results.channels[0]?.alternatives[0];
    return { transcript: alt?.transcript ?? '', words: (alt?.words ?? []).map((w) => ({ w: w.punctuated_word ?? w.word, start: w.start, end: w.end, conf: w.confidence })), confidence: alt?.confidence ?? null, provider: 'deepgram', audio_seconds: j.metadata?.duration ?? null };
  }
}
