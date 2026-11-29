import type Anthropic from '@anthropic-ai/sdk';
import { Body, Controller, Delete, Get, HttpCode, Logger, Param, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import mammoth from 'mammoth';
import { z } from 'zod';
import { CurrentUser } from '../common/auth-context';
import { config } from '../config';
import type { AuthUser } from '../common/auth-context';
import { Errors } from '../common/errors';
import { newId } from '../common/crypto';
import { parse } from '../common/zod';
import { PrismaService } from '../infra/prisma.service';
import { RateLimitService } from '../infra/rate-limit.service';
import { StorageService } from '../infra/storage.service';
import { UploadsService } from '../uploads/uploads.service';
import { ClaudeService, PermanentAiError } from './claude.service';
import { CHAT_SYSTEM } from './prompts';

const HISTORY = 20;

/** A-IELTS chatbot (docs/02 mục 10.1). System prompt cố định ở server; trả lời stream SSE: delta / done / error. */
@Controller('ai/chat/sessions')
export class ChatController {
  private readonly log = new Logger(ChatController.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly claude: ClaudeService,
    private readonly uploads: UploadsService,
    private readonly storage: StorageService,
    private readonly rl: RateLimitService,
  ) {}

  private async owned(userId: string, id: string) {
    const s = await this.prisma.chatSession.findUnique({ where: { id } });
    if (!s || s.userId !== userId) throw Errors.notFound();
    return s;
  }

  @Post()
  async create(@CurrentUser() u: AuthUser) {
    const s = await this.prisma.chatSession.create({ data: { id: newId(), userId: u.id } });
    return { id: s.id, created_at: s.createdAt.toISOString() };
  }

  @Get()
  async list(@Query() q: unknown, @CurrentUser() u: AuthUser) {
    const d = parse(z.object({ cursor: z.string().max(40).optional() }), q);
    const rows = await this.prisma.chatSession.findMany({ where: { userId: u.id, ...(d.cursor ? { id: { lt: d.cursor } } : {}) }, orderBy: { id: 'desc' }, take: 20 });
    return { data: rows.map((s) => ({ id: s.id, title: s.title, updated_at: s.updatedAt.toISOString() })), next_cursor: rows.length === 20 ? rows[rows.length - 1].id : null };
  }

  @Get(':id/messages')
  async messages(@Param('id') id: string, @CurrentUser() u: AuthUser) {
    await this.owned(u.id, id);
    const rows = await this.prisma.chatMessage.findMany({ where: { sessionId: id }, orderBy: { createdAt: 'asc' }, take: 200 });
    const ups = await this.prisma.upload.findMany({ where: { id: { in: rows.flatMap((r) => r.attachments) } }, select: { id: true, originalName: true, mime: true } });
    return { data: rows.map((m) => ({ id: m.id, role: m.role, content: m.content, attachments: m.attachments.map((a) => ups.find((x) => x.id === a)).filter(Boolean).map((x) => ({ id: x!.id, name: x!.originalName, mime: x!.mime })), created_at: m.createdAt.toISOString() })) };
  }

  @Delete(':id') @HttpCode(204)
  async remove(@Param('id') id: string, @CurrentUser() u: AuthUser) {
    await this.owned(u.id, id);
    await this.prisma.chatSession.delete({ where: { id } });
  }

  /** Tóm tắt hồ sơ học tập của CHÍNH người dùng (không đưa dữ liệu người khác vào ngữ cảnh). */
  private async profile(userId: string) {
    const [goal, recent] = await Promise.all([
      this.prisma.learningGoal.findUnique({ where: { userId } }),
      this.prisma.attempt.findMany({ where: { userId, status: 'GRADED' }, orderBy: { submittedAt: 'desc' }, take: 5, include: { results: true } }),
    ]);
    const g = goal ? `Target band ${goal.targetBand ?? '?'}, exam date ${goal.examDate?.toISOString().slice(0, 10) ?? 'unknown'}, priority skills ${(goal.prioritySkills ?? []).join(', ') || 'none'}.` : 'No learning goal set.';
    const r = recent.length ? recent.map((a) => a.results.map((x) => `${x.skill} ${x.band}`).join(', ')).join(' | ') : 'No graded tests yet.';
    return `Learner study summary: ${g} Recent results: ${r}`;
  }

  private async attachmentBlocks(userId: string, ids: string[]): Promise<Anthropic.ContentBlockParam[]> {
    const out: Anthropic.ContentBlockParam[] = [];
    for (const id of ids) {
      const up = await this.uploads.own(userId, id, 'CHAT_ATTACHMENT');
      const buf = await this.storage.get(up.storageKey);
      if (up.mime === 'image/jpeg' || up.mime === 'image/png') out.push({ type: 'image', source: { type: 'base64', media_type: up.mime, data: buf.toString('base64') } });
      else if (up.mime === 'application/pdf') out.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: buf.toString('base64') }, title: up.originalName ?? 'document.pdf' });
      else {
        const { value } = await mammoth.extractRawText({ buffer: buf });
        out.push({ type: 'document', source: { type: 'text', media_type: 'text/plain', data: value.slice(0, 200_000) }, title: up.originalName ?? 'document.docx' });
      }
    }
    return out;
  }

  @Post(':id/messages')
  async send(@Param('id') id: string, @Body() body: unknown, @CurrentUser() u: AuthUser, @Res() res: Response) {
    const d = parse(z.object({ content: z.string().trim().min(1).max(2000), attachments: z.array(z.string().max(40)).max(3).optional() }), body);
    const s = await this.owned(u.id, id);
    await this.rl.consume(`chat:${u.id}`, 30, 3600, 'Bạn đã gửi quá 30 tin trong 1 giờ. Vui lòng thử lại sau.');
    const files = await this.attachmentBlocks(u.id, d.attachments ?? []);
    const history = (await this.prisma.chatMessage.findMany({ where: { sessionId: id }, orderBy: { createdAt: 'desc' }, take: HISTORY })).reverse();
    await this.prisma.chatMessage.create({ data: { id: newId(), sessionId: id, role: 'user', content: d.content, attachments: d.attachments ?? [] } });
    if (!s.title) await this.prisma.chatSession.update({ where: { id }, data: { title: d.content.slice(0, 80) } });

    res.status(200).setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();
    const send = (event: string, data: unknown) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

    let text = '';
    try {
      const messages: Anthropic.MessageParam[] = [
        ...history.map((m) => ({ role: m.role as 'user' | 'assistant', content: m.attachments.length ? `${m.content}\n[đã đính kèm ${m.attachments.length} tệp]` : m.content })),
        { role: 'user', content: [...files, { type: 'text', text: d.content }] },
      ];
      if (config().AI_FAKE) {
        text = `Giả lập trả lời: ${d.content.slice(0, 50)} (${files.length} tệp)`;
        send('delta', { text });
        const msg = await this.prisma.chatMessage.create({ data: { id: newId(), sessionId: id, role: 'assistant', content: text, attachments: [] } });
        send('done', { message_id: msg.id, text });
        return;
      }
      const stream = this.claude.client().messages.stream({
        model: this.claude.model,
        max_tokens: 4000,
        output_config: { effort: 'low' },
        system: [{ type: 'text', text: CHAT_SYSTEM, cache_control: { type: 'ephemeral' } }, { type: 'text', text: await this.profile(u.id) }],
        messages,
      });
      res.on('close', () => stream.abort());
      for await (const ev of stream) {
        if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') {
          text += ev.delta.text;
          send('delta', { text: ev.delta.text });
        }
      }
      const final = await stream.finalMessage();
      if (final.stop_reason === 'refusal') text ||= 'Xin lỗi, mình không thể hỗ trợ yêu cầu này.';
      const msg = await this.prisma.chatMessage.create({ data: { id: newId(), sessionId: id, role: 'assistant', content: text, attachments: [], usage: final.usage as object } });
      send('done', { message_id: msg.id, text });
    } catch (e) {
      this.log.warn(`Chat lỗi: ${(e as Error).message}`);
      if (text) await this.prisma.chatMessage.create({ data: { id: newId(), sessionId: id, role: 'assistant', content: text, attachments: [] } });
      send('error', { message: e instanceof PermanentAiError ? 'Trợ lý AI chưa được cấu hình. Vui lòng thử lại sau.' : 'Trợ lý AI đang bận. Vui lòng thử lại sau.' });
    } finally {
      res.end();
    }
  }
}
