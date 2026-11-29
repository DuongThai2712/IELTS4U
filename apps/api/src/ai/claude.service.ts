import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { AppError } from '../common/errors';
import { config } from '../config';
import { OCR_SYSTEM, SPEAKING_SYSTEM, WRITING_SYSTEM } from './prompts';

const band = z.number().min(0).max(9);
const crit = z.object({ band, comment: z.string() });

export const WritingGrade = z.object({
  criteria: z.object({ task: crit, coherence: crit, lexical: crit, grammar: crit }),
  word_count: z.number().int(),
  strengths: z.array(z.string()),
  improvements: z.array(z.string()),
  suggestions: z.array(z.string()),
});
export const SpeakingGrade = z.object({
  criteria: z.object({ fluency: crit, lexical: crit, grammar: crit, pronunciation: crit }),
  per_part: z.array(z.object({ part: z.number().int(), band, comment: z.string() })),
  comment: z.string(),
  strengths: z.array(z.string()),
  improvements: z.array(z.string()),
  suggestions: z.array(z.string()),
});
export const OcrResult = z.object({ text: z.string(), confidence: z.number().min(0).max(1) });

export type Img = { data: Buffer; mime: 'image/jpeg' | 'image/png' };

/** Lỗi không nên thử lại (cấu hình sai, bị từ chối). */
export class PermanentAiError extends Error {}

/** Claude Haiku 5.5 cho chấm Writing/Speaking, OCR viết tay và chatbot (quyết định vòng 17, 21). */
@Injectable()
export class ClaudeService {
  private c?: Anthropic;
  get model() {
    return config().AI_MODEL;
  }
  client(): Anthropic {
    const key = config().ANTHROPIC_API_KEY;
    if (!key) throw new PermanentAiError('Chưa cấu hình ANTHROPIC_API_KEY');
    this.c ??= new Anthropic({ apiKey: key, maxRetries: 2, timeout: 120_000 });
    return this.c;
  }

  private async parse<T extends z.ZodType>(schema: T, system: string, content: Anthropic.ContentBlockParam[], maxTokens: number, effort: 'low' | 'medium') {
    const r = await this.client().messages.parse({
      model: this.model,
      max_tokens: maxTokens,
      system,
      output_config: { effort, format: zodOutputFormat(schema) },
      messages: [{ role: 'user', content }],
    });
    if (r.stop_reason === 'refusal') throw new PermanentAiError('Mô hình từ chối xử lý nội dung này');
    if (!r.parsed_output) throw new Error(`Không đọc được kết quả AI (stop_reason=${r.stop_reason})`);
    return { out: r.parsed_output as z.infer<T>, usage: r.usage, model: r.model };
  }

  /** Kết quả giả lập cho kiểm thử (AI_FAKE=true). */
  private fake<T>(out: T) {
    return Promise.resolve({ out, usage: { input_tokens: 0, output_tokens: 0 }, model: 'fake' });
  }

  gradeWriting(task: { number: 1 | 2; prompt: string; image?: Img; text: string }) {
    if (config().AI_FAKE) {
      const c = { band: 6.5, comment: 'Giả lập' };
      return this.fake({ criteria: { task: c, coherence: c, lexical: { band: 7, comment: 'Giả lập' }, grammar: c }, word_count: 0, strengths: ['Giả lập'], improvements: [], suggestions: [] });
    }
    const content: Anthropic.ContentBlockParam[] = [];
    if (task.image) content.push({ type: 'image', source: { type: 'base64', media_type: task.image.mime, data: task.image.data.toString('base64') } });
    content.push({
      type: 'text',
      text: `IELTS Academic Writing Task ${task.number}.\n<task_prompt>\n${task.prompt}\n</task_prompt>\n${task.image ? 'The chart/diagram for the task is attached above.\n' : ''}<candidate_response>\n${task.text}\n</candidate_response>`,
    });
    return this.parse(WritingGrade, WRITING_SYSTEM, content, 4000, 'medium');
  }

  gradeSpeaking(parts: { order: number; title: string; questions: { prompt: string; transcript: string; seconds: number; confidence: number | null }[] }[]) {
    if (config().AI_FAKE) {
      const c = { band: 6, comment: 'Giả lập' };
      return this.fake({ criteria: { fluency: c, lexical: c, grammar: c, pronunciation: { band: 6.5, comment: 'Giả lập' } }, per_part: parts.map((p) => ({ part: p.order, band: 6, comment: 'Giả lập' })), comment: 'Giả lập', strengths: [], improvements: [], suggestions: [] });
    }
    const body = parts
      .map((p) => `<part number="${p.order}" title="${p.title}">\n${p.questions.map((q, i) => `<question index="${i + 1}" seconds="${q.seconds}" asr_confidence="${q.confidence ?? 'n/a'}">\n<prompt>${q.prompt}</prompt>\n<transcript>${q.transcript || '(no speech)'}</transcript>\n</question>`).join('\n')}\n</part>`)
      .join('\n');
    return this.parse(SpeakingGrade, SPEAKING_SYSTEM, [{ type: 'text', text: body }], 4000, 'medium');
  }

  ocr(images: Img[]) {
    if (config().AI_FAKE) return this.fake({ text: `Handwritten text from ${images.length} page(s).`, confidence: 0.9 });
    const content: Anthropic.ContentBlockParam[] = images.map((im) => ({ type: 'image', source: { type: 'base64', media_type: im.mime, data: im.data.toString('base64') } }) as Anthropic.ImageBlockParam);
    content.push({ type: 'text', text: `Transcribe the handwritten answer on these ${images.length} page(s).` });
    return this.parse(OcrResult, OCR_SYSTEM, content, 8000, 'low');
  }
}

export function aiConfigError() {
  return new AppError(503, 'AI_NOT_CONFIGURED', 'Trợ lý AI chưa được cấu hình. Vui lòng thử lại sau.');
}
