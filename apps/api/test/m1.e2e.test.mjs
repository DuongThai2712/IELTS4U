// Kiểm thử đầu-cuối Module 1 + A-IELTS (docs/02 mục 1.6, 4, 10). AI chạy chế độ giả lập (AI_FAKE=true), không gọi dịch vụ ngoài.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

for (const line of readFileSync(new URL('../.env.test', import.meta.url), 'utf8').split('\n')) {
  const m = line.match(/^([A-Z_0-9]+)=(.*)$/);
  if (m) process.env[m[1]] = m[2];
}
const require = createRequire(import.meta.url);
const { createApp } = require('../dist/main.js');
const { MailService } = require('../dist/infra/mail.service.js');
const { PrismaClient } = require('@prisma/client');
const Redis = require('ioredis');
const sharp = require('sharp');

let app, base, prisma, redis, examId;
let ipSeq = 1;
const newIp = () => `10.1.${Math.floor(ipSeq / 250)}.${(ipSeq++ % 250) + 1}`;
const PASS = 'GoodPass123';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(method, path, { body, token, headers = {} } = {}) {
  const h = { 'content-type': 'application/json', 'x-forwarded-for': '10.9.9.9', ...headers };
  if (token) h.authorization = `Bearer ${token}`;
  const res = await fetch(base + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = text; }
  return { status: res.status, json, text };
}
async function upload(token, purpose, buf, name, type = 'application/octet-stream') {
  const fd = new FormData();
  fd.set('purpose', purpose);
  fd.set('file', new Blob([buf], { type }), name);
  const res = await fetch(base + '/uploads', { method: 'POST', headers: { authorization: `Bearer ${token}`, 'x-forwarded-for': '10.9.9.9' }, body: fd });
  return { status: res.status, json: await res.json() };
}
async function user(email) {
  const ip = newIp();
  await call('POST', '/auth/register', { headers: { 'x-forwarded-for': ip }, body: { full_name: 'Học Viên', email, password: PASS, confirm_password: PASS, accept_terms: true } });
  const token = [...MailService.outbox].reverse().find((m) => m.to === email)?.text.match(/token=([A-Za-z0-9_-]+)/)?.[1];
  await call('POST', '/auth/verify-email', { body: { token } });
  const l = await call('POST', '/auth/login', { headers: { 'x-forwarded-for': ip }, body: { email, password: PASS, device: { fingerprint: 'fp-device-1', name: 'Device 1' } } });
  return l.json.access_token;
}
async function waitStatus(token, attemptId, want, ms = 15000) {
  for (let t = 0; t < ms; t += 300) {
    const r = await call('GET', `/attempts/${attemptId}/result`, { token });
    if (want.includes(r.json.status)) return r.json;
    await sleep(300);
  }
  assert.fail(`không đạt trạng thái ${want}`);
}

/** Đề kỹ thuật nhỏ cho kiểm thử (không phải nội dung đề thật). */
async function seedExam() {
  const id = 'EXAM_TEST_1';
  const q = (n, gid, key, extra = {}) => ({ id: `${gid}_Q${n}`, groupId: gid, number: n, prompt: `Question ${n}`, answerKey: key, ...extra });
  await prisma.exam.create({ data: { id, title: 'Đề kiểm thử 1', source: 'ACTUAL_TEST', status: 'PUBLISHED', publishedAt: new Date() } });
  const secs = [['LISTENING', 32], ['READING', 60], ['WRITING', 60], ['SPEAKING', 13]];
  for (const [skill, dur] of secs) await prisma.examSection.create({ data: { id: `S_${skill}`, examId: id, skill, durationMinutes: dur } });
  await prisma.examPart.create({ data: { id: 'P_L1', sectionId: 'S_LISTENING', order: 1, title: 'Part 1' } });
  await prisma.examPart.create({ data: { id: 'P_L2', sectionId: 'S_LISTENING', order: 2, title: 'Part 2' } });
  await prisma.questionGroup.create({ data: { id: 'G_L1', partId: 'P_L1', order: 1, instructions: 'Write ONE WORD ONLY', type: 'FORM_COMPLETION' } });
  await prisma.question.createMany({ data: [q(1, 'G_L1', { accept: ['library', 'the library'] }, { wordLimit: 1 }), q(2, 'G_L1', { accept: ['Monday'] }, { wordLimit: 1 })] });
  await prisma.questionGroup.create({ data: { id: 'G_L2', partId: 'P_L2', order: 1, instructions: 'Choose A, B or C', type: 'MCQ_SINGLE' } });
  await prisma.question.createMany({ data: [q(3, 'G_L2', { choice: 'B' }, { options: ['A', 'B', 'C'] })] });
  await prisma.examPart.create({ data: { id: 'P_R1', sectionId: 'S_READING', order: 1, title: 'Passage 1', stimulus: { passage: 'Text' } } });
  await prisma.questionGroup.create({ data: { id: 'G_R1', partId: 'P_R1', order: 1, instructions: 'TRUE / FALSE / NOT GIVEN', type: 'TFNG' } });
  await prisma.question.createMany({ data: [q(1, 'G_R1', { choice: 'TRUE' }), q(2, 'G_R1', { choice: 'NOT GIVEN' })] });
  for (const [n, t] of [[1, 'Task 1'], [2, 'Task 2']]) {
    await prisma.examPart.create({ data: { id: `P_W${n}`, sectionId: 'S_WRITING', order: n, title: t, stimulus: { prompt: `Write about topic ${n}.` } } });
    await prisma.questionGroup.create({ data: { id: `G_W${n}`, partId: `P_W${n}`, order: 1, instructions: 'Write', type: 'WRITING_TASK' } });
  }
  for (const n of [1, 2, 3]) {
    await prisma.examPart.create({ data: { id: `P_S${n}`, sectionId: 'S_SPEAKING', order: n, title: `Part ${n}`, timing: { prepSeconds: n === 2 ? 60 : 0, answerSeconds: n === 2 ? 120 : 30 } } });
    await prisma.questionGroup.create({ data: { id: `G_S${n}`, partId: `P_S${n}`, order: 1, instructions: 'Answer', type: 'SPEAKING_QUESTION' } });
    await prisma.question.create({ data: q(1, `G_S${n}`, null) });
  }
  return id;
}

before(async () => {
  prisma = new PrismaClient();
  redis = new Redis(process.env.REDIS_URL);
  await redis.flushdb();
  await prisma.$executeRawUnsafe('TRUNCATE users, exams, ai_jobs, security_events, ip_blocks, system_settings, audit_logs CASCADE');
  app = await createApp();
  await app.listen(0);
  base = `http://127.0.0.1:${app.getHttpServer().address().port}/api/v1`;
  examId = await seedExam();
});
after(async () => { await app.close(); await prisma.$disconnect(); redis.disconnect(); });

describe('Tải tệp', () => {
  test('kiểm tra magic bytes, kích thước; ảnh được mã hóa lại; chỉ chủ tệp lấy được URL', async () => {
    const a = await user('up1@test.vn');
    const b = await user('up2@test.vn');
    const fake = await upload(a, 'handwriting', Buffer.from('not an image at all'), 'x.png', 'image/png');
    assert.equal(fake.status, 415);
    const png = await sharp({ create: { width: 20, height: 20, channels: 3, background: '#fff' } }).png().withMetadata({ exif: { IFD0: { Copyright: 'secret' } } }).toBuffer();
    const ok = await upload(a, 'handwriting', png, 'page.png', 'image/png');
    assert.equal(ok.status, 201);
    const u = await call('GET', `/files/${ok.json.upload_id}/url`, { token: a });
    assert.equal(u.status, 200);
    const raw = await fetch(new URL(u.json.url, base.replace('/api/v1', '')));
    assert.equal(raw.status, 200);
    const meta = await sharp(Buffer.from(await raw.arrayBuffer())).metadata();
    assert.equal(meta.exif, undefined, 'đã xóa EXIF');
    assert.equal((await call('GET', `/files/${ok.json.upload_id}/url`, { token: b })).status, 404, 'người khác không lấy được');
    const tampered = new URL(u.json.url, 'http://x');
    tampered.searchParams.set('key', 'avatar/other.png');
    assert.equal((await fetch(base.replace('/api/v1', '') + tampered.pathname + tampered.search)).status, 403);
  });
});

describe('Đề thi & làm bài Listening/Reading', () => {
  test('danh sách, chi tiết, trạng thái riêng; không lộ đáp án; tự lưu theo client_seq; nộp và chấm', async () => {
    const t = await user('lr@test.vn');
    const list = await call('GET', '/exams?q=kiểm thử', { token: t });
    assert.equal(list.json.data[0].status, 'NOT_STARTED');
    assert.deepEqual(list.json.data[0].skills.map((s) => [s.parts.length, s.questions]), [[2, 3], [1, 2], [2, 0], [3, 3]]);
    assert.equal((await call('GET', '/exams', {})).status, 401, 'khách không xem được');

    const start = await call('POST', '/attempts', { token: t, body: { exam_id: examId, mode: 'PRACTICE', skill: 'LISTENING', time_limit_minutes: null } });
    assert.equal(start.status, 201);
    assert.ok(!JSON.stringify(start.json).includes('library'), 'không lộ đáp án');
    const id = start.json.attempt_id;
    const dup = await call('POST', '/attempts', { token: t, body: { exam_id: examId, mode: 'PRACTICE', skill: 'LISTENING' } });
    assert.equal(dup.json.error.code, 'ATTEMPT_IN_PROGRESS');
    assert.equal(dup.json.error.details.attempt_id, id);
    assert.equal((await call('GET', `/exams?status=IN_PROGRESS`, { token: t })).json.data.length, 1);

    assert.equal((await call('PATCH', `/attempts/${id}/answers`, { token: t, body: { client_seq: 2, answers: [{ question_id: 'G_L1_Q1', value: ' LIBRARY ' }, { question_id: 'G_L1_Q2', value: 'monday morning' }, { question_id: 'G_L2_Q3', value: 'B' }] } })).json.saved, true);
    const stale = await call('PATCH', `/attempts/${id}/answers`, { token: t, body: { client_seq: 1, answers: [{ question_id: 'G_L2_Q3', value: 'A' }] } });
    assert.equal(stale.json.saved, false, 'bản cũ hơn bị bỏ');
    const got = await call('GET', `/attempts/${id}`, { token: t });
    assert.equal(got.json.answers.find((a) => a.question_id === 'G_L2_Q3').value, 'B');

    assert.equal((await call('POST', `/attempts/${id}/submit`, { token: t })).status, 400, 'thiếu Idempotency-Key');
    const sub = await call('POST', `/attempts/${id}/submit`, { token: t, headers: { 'idempotency-key': 'k1' } });
    assert.equal(sub.json.status, 'GRADED');
    const again = await call('POST', `/attempts/${id}/submit`, { token: t, headers: { 'idempotency-key': 'k1' } });
    assert.equal(again.json.status, 'GRADED');
    const res = await call('GET', `/attempts/${id}/result`, { token: t });
    const L = res.json.skills[0];
    assert.equal(L.correct, 2, '" LIBRARY " đúng (không phân biệt hoa/thường, bỏ khoảng trắng); "monday morning" vượt giới hạn 1 từ');
    assert.equal(L.total, 3);
    assert.equal(res.json.band_overall, 6.5, '2/3 → 27/40 → 6.5');
    assert.equal(L.parts[0].questions[0].correct_answer, 'library');
    assert.equal((await call('PATCH', `/attempts/${id}/answers`, { token: t, body: { client_seq: 9, answers: [] } })).json.error.code, 'ATTEMPT_CLOSED');
    assert.equal((await call('GET', `/exams/${examId}`, { token: t })).json.attempt_count, 1);
  });

  test('SIMULATION áp thời lượng chuẩn; hết giờ thì server tự nộp (TIMER)', async () => {
    const t = await user('sim@test.vn');
    const s = await call('POST', '/attempts', { token: t, body: { exam_id: examId, mode: 'SIMULATION', skill: 'READING', time_limit_minutes: 5 } });
    const ms = new Date(s.json.deadline_at) - new Date(s.json.started_at);
    assert.ok(Math.abs(ms - 60 * 60_000) < 5000, 'Reading 60 phút');
    await prisma.attempt.update({ where: { id: s.json.attempt_id }, data: { deadlineAt: new Date(Date.now() - 10_000) } });
    const r = await waitStatus(t, s.json.attempt_id, ['GRADED']);
    assert.equal(r.skills[0].correct, 0);
    const a = await prisma.attempt.findUnique({ where: { id: s.json.attempt_id } });
    assert.equal(a.submittedBy, 'TIMER');
  });

  test('người khác không xem / sửa được lượt làm (chống IDOR); đánh giá đề chỉ sau khi nộp', async () => {
    const a = await user('own1@test.vn');
    const b = await user('own2@test.vn');
    assert.equal((await call('PUT', `/exams/${examId}/reviews/me`, { token: a, body: { stars: 5 } })).status, 403);
    const s = await call('POST', '/attempts', { token: a, body: { exam_id: examId, mode: 'PRACTICE', skill: 'READING' } });
    assert.equal((await call('GET', `/attempts/${s.json.attempt_id}`, { token: b })).status, 404);
    assert.equal((await call('POST', `/attempts/${s.json.attempt_id}/submit`, { token: b, headers: { 'idempotency-key': 'x' } })).status, 404);
    await call('POST', `/attempts/${s.json.attempt_id}/submit`, { token: a, headers: { 'idempotency-key': 'y' } });
    assert.equal((await call('PUT', `/exams/${examId}/reviews/me`, { token: a, body: { stars: 4, comment: 'Tốt' } })).status, 200);
    await call('PUT', `/exams/${examId}/reviews/me`, { token: a, body: { stars: 2 } });
    const e = await call('GET', `/exams/${examId}`, { token: a });
    assert.equal(e.json.rating_count, 1);
    assert.equal(e.json.rating_avg, 2);
  });
});

describe('A-IELTS: Writing, viết tay, Speaking, chatbot', () => {
  test('Writing: OCR ảnh viết tay rồi chấm AI 2 task (Task 2 tính gấp đôi)', async () => {
    const t = await user('wr@test.vn');
    const s = await call('POST', '/attempts', { token: t, body: { exam_id: examId, mode: 'PRACTICE', skill: 'WRITING' } });
    const id = s.json.attempt_id;
    const png = await sharp({ create: { width: 30, height: 30, channels: 3, background: '#eee' } }).png().toBuffer();
    const up = await upload(t, 'handwriting', png, 'p1.png', 'image/png');
    const other = await user('wr2@test.vn');
    const up2 = await upload(other, 'handwriting', png, 'p.png', 'image/png');
    assert.equal((await call('POST', `/attempts/${id}/writing/P_W1/handwriting`, { token: t, body: { upload_ids: [up2.json.upload_id] } })).status, 400, 'không dùng tệp của người khác');
    assert.equal((await call('POST', `/attempts/${id}/writing/P_W1/handwriting`, { token: t, body: { upload_ids: [up.json.upload_id] } })).status, 202);
    let ocr;
    for (let i = 0; i < 40; i++) {
      ocr = await call('GET', `/attempts/${id}/writing/P_W1/handwriting`, { token: t });
      if (ocr.json.status !== 'PENDING') break;
      await sleep(250);
    }
    assert.equal(ocr.json.status, 'DONE');
    await call('PATCH', `/attempts/${id}/answers`, { token: t, body: { client_seq: 1, writing: [{ task_id: 'P_W1', text: ocr.json.text }, { task_id: 'P_W2', text: 'Some people think...' }] } });
    assert.equal((await call('POST', `/attempts/${id}/submit`, { token: t, headers: { 'idempotency-key': 'w' } })).json.status, 'GRADING');
    const r = await waitStatus(t, id, ['GRADED', 'AI_FAILED']);
    assert.equal(r.status, 'GRADED');
    const W = r.skills[0];
    assert.equal(W.ai_generated, true);
    assert.equal(W.tasks.length, 2);
    assert.equal(W.tasks[0].band, 6.5, 'trung bình 6.625 làm tròn xuống 6.5');
    assert.equal(W.band, 6.5);
  });

  test('Speaking: ghi âm từng câu → giọng nói thành chữ → chấm AI theo từng part', async () => {
    const t = await user('sp@test.vn');
    const s = await call('POST', '/attempts', { token: t, body: { exam_id: examId, mode: 'PRACTICE', skill: 'SPEAKING' } });
    const id = s.json.attempt_id;
    const mp3 = execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1', '-f', 'mp3', 'pipe:1']);
    for (const n of [1, 2, 3]) {
      const up = await upload(t, 'speaking_answer', mp3, `q${n}.mp3`, 'audio/mpeg');
      assert.equal(up.status, 201);
      assert.equal((await call('PUT', `/attempts/${id}/speaking/G_S${n}_Q1/recording`, { token: t, body: { upload_id: up.json.upload_id, duration_ms: 1000 } })).status, 200);
    }
    await call('POST', `/attempts/${id}/submit`, { token: t, headers: { 'idempotency-key': 's' } });
    const r = await waitStatus(t, id, ['GRADED', 'AI_FAILED']);
    assert.equal(r.status, 'GRADED');
    const S = r.skills[0];
    assert.equal(S.band, 6, '6, 6, 6, 6.5 → 6.125 → 6.0');
    assert.equal(S.parts.length, 3);
    assert.ok(S.parts[0].questions[0].transcript);
    assert.ok(S.parts[0].questions[0].audio_url);
  });

  test('Full Test: lần lượt 4 kỹ năng rồi tính band tổng', async () => {
    const t = await user('full@test.vn');
    const s = await call('POST', '/attempts', { token: t, body: { exam_id: examId, mode: 'FULL_TEST' } });
    assert.equal(s.json.current_skill, 'LISTENING');
    const id = s.json.attempt_id;
    let v = await call('POST', `/attempts/${id}/sections/LISTENING/finish`, { token: t });
    assert.equal(v.json.current_skill, 'READING');
    assert.equal((await call('GET', `/exams/${examId}`, { token: t })).json.my_progress_percent, 25);
    v = await call('POST', `/attempts/${id}/submit`, { token: t, headers: { 'idempotency-key': 'f1' } });
    assert.equal(v.json.current_skill, 'WRITING', 'Full Test: nộp = sang kỹ năng tiếp theo');
    await call('POST', `/attempts/${id}/sections/WRITING/finish`, { token: t });
    await call('POST', `/attempts/${id}/submit`, { token: t, headers: { 'idempotency-key': 'f2' } });
    const r = await waitStatus(t, id, ['GRADED', 'AI_FAILED']);
    assert.equal(r.skills.length, 4);
    assert.equal(typeof r.band_overall, 'number');
  });

  test('Chatbot: phiên chat, trả lời SSE, tệp đính kèm (ảnh/PDF/DOCX < 5 MB), chống IDOR', async () => {
    const t = await user('chat@test.vn');
    const other = await user('chat2@test.vn');
    const s = await call('POST', '/ai/chat/sessions', { token: t });
    const png = await sharp({ create: { width: 10, height: 10, channels: 3, background: '#fff' } }).png().toBuffer();
    const up = await upload(t, 'chat_attachment', png, 'essay.png', 'image/png');
    assert.equal(up.status, 201);
    const res = await fetch(`${base}/ai/chat/sessions/${s.json.id}/messages`, { method: 'POST', headers: { authorization: `Bearer ${t}`, 'content-type': 'application/json' }, body: JSON.stringify({ content: 'Chấm giúp mình bài này', attachments: [up.json.upload_id] }) });
    assert.match(res.headers.get('content-type'), /text\/event-stream/);
    const body = await res.text();
    assert.match(body, /event: delta/);
    assert.match(body, /event: done/);
    const msgs = await call('GET', `/ai/chat/sessions/${s.json.id}/messages`, { token: t });
    assert.equal(msgs.json.data.length, 2);
    assert.equal(msgs.json.data[0].attachments[0].name, 'essay.png');
    assert.equal((await call('GET', `/ai/chat/sessions/${s.json.id}/messages`, { token: other })).status, 404);
    const big = await upload(t, 'chat_attachment', Buffer.concat([png, Buffer.alloc(6 * 1024 * 1024)]), 'big.png', 'image/png');
    assert.equal(big.status, 413);
  });
});
