// Đề mẫu KỸ THUẬT cho môi trường dev: nội dung tự viết, chỉ để chạy thử giao diện Module 1.
// KHÔNG dùng làm đề thật — đề thật nhập qua Module 2 hoặc từ bộ đề chủ dự án cung cấp.
// Chạy: node scripts/seed-dev-exam.mjs (đọc .env)
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';

for (const line of readFileSync(new URL('../.env', import.meta.url), 'utf8').split('\n')) {
  const m = line.match(/^([A-Z_0-9]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
}
const require = createRequire(import.meta.url);
const { PrismaClient } = require('@prisma/client');
const sharp = require('sharp');
const prisma = new PrismaClient();
const root = resolve(new URL('..', import.meta.url).pathname, process.env.STORAGE_DIR || './storage');
const put = (key, buf) => { const p = resolve(root, key); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, buf); return key; };

const ID = 'DEV_EXAM_1';
await prisma.exam.deleteMany({ where: { id: ID } });

const cover = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="226" height="296"><rect width="226" height="296" fill="#2b2d42"/><text x="20" y="70" font-size="40" font-family="sans-serif" font-weight="700" fill="#fff">IELTS</text><text x="20" y="110" font-size="18" font-family="sans-serif" fill="#c47f2c">ĐỀ MẪU</text><text x="20" y="135" font-size="18" font-family="sans-serif" fill="#c47f2c">KỸ THUẬT</text></svg>`)).png().toBuffer();
const chart = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="360"><rect width="600" height="360" fill="#fff"/><text x="300" y="30" text-anchor="middle" font-size="18" font-family="sans-serif">Bicycle trips per day in a city (thousands)</text>${[['2000', 12], ['2005', 18], ['2010', 27], ['2015', 35], ['2020', 46]].map(([y, v], i) => `<rect x="${70 + i * 105}" y="${320 - v * 5}" width="60" height="${v * 5}" fill="#c47f2c"/><text x="${100 + i * 105}" y="340" text-anchor="middle" font-size="14" font-family="sans-serif">${y}</text><text x="${100 + i * 105}" y="${312 - v * 5}" text-anchor="middle" font-size="13" font-family="sans-serif">${v}</text>`).join('')}</svg>`)).png().toBuffer();
const audio = execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=330:duration=90', '-f', 'mp3', 'pipe:1'], { maxBuffer: 50e6 });

await prisma.exam.create({ data: { id: ID, title: 'ĐỀ MẪU KỸ THUẬT - Test 1', source: 'ACTUAL_TEST', status: 'PUBLISHED', publishedAt: new Date(), coverKey: put(`exam_media/${ID}/cover.png`, cover) } });
const sec = async (skill, dur, extra = {}) => prisma.examSection.create({ data: { id: `${ID}_${skill}`, examId: ID, skill, durationMinutes: dur, ...extra } });
await sec('LISTENING', 32, { audioKey: put(`exam_media/${ID}/listening.mp3`, audio) });
await sec('READING', 60);
await sec('WRITING', 60);
await sec('SPEAKING', 13);

let qn = 1;
async function part(skill, order, title, stimulus, groups, timing) {
  const pid = `${ID}_${skill[0]}${order}`;
  await prisma.examPart.create({ data: { id: pid, sectionId: `${ID}_${skill}`, order, title, stimulus, timing } });
  let gi = 1;
  for (const g of groups) {
    const gid = `${pid}_G${gi}`;
    await prisma.questionGroup.create({ data: { id: gid, partId: pid, order: gi++, instructions: g.instructions, type: g.type, options: g.options } });
    for (const q of g.questions) {
      const number = skill === 'LISTENING' || skill === 'READING' ? qn++ : q.n;
      await prisma.question.create({ data: { id: `${gid}_Q${number}`, groupId: gid, number, prompt: q.p, options: q.o, answerKey: q.k, wordLimit: q.w } });
    }
  }
}
const fill = (items) => items.map(([p, a]) => ({ p, k: { accept: [a] }, w: 2 }));
const mcq = (items) => items.map(([p, o, a]) => ({ p, o, k: { choice: a } }));

// Listening: 4 part × 10 câu
qn = 1;
await part('LISTENING', 1, 'Part 1', {}, [{ instructions: 'Complete the form below. Write NO MORE THAN TWO WORDS for each answer.', type: 'FORM_COMPLETION', questions: fill([['Name of club:', 'river club'], ['Meeting day:', 'thursday'], ['Start time:', 'seven'], ['Place:', 'town hall'], ['Membership fee per year:', 'forty'], ['Bring:', 'water bottle'], ['Contact person:', 'anna'], ['Phone number ends in:', 'nine'], ['Parking:', 'free'], ['Website section:', 'events']]) }]);
await part('LISTENING', 2, 'Part 2', {}, [{ instructions: 'Choose the correct letter, A, B or C.', type: 'MCQ_SINGLE', questions: mcq(Array.from({ length: 10 }, (_, i) => [`Statement ${i + 11} about the city tour`, ['A', 'B', 'C'], ['A', 'B', 'C'][i % 3]])) }]);
await part('LISTENING', 3, 'Part 3', {}, [{ instructions: 'Write ONE WORD ONLY for each answer.', type: 'SENTENCE_COMPLETION', questions: Array.from({ length: 10 }, (_, i) => ({ p: `The students agree that topic ${i + 1} needs more ______.`, k: { accept: ['research'] }, w: 1 })) }]);
await part('LISTENING', 4, 'Part 4', {}, [{ instructions: 'Write ONE WORD ONLY for each answer.', type: 'SENTENCE_COMPLETION', questions: Array.from({ length: 10 }, (_, i) => ({ p: `Lecture note ${i + 1}: bees use ______ to find flowers.`, k: { accept: ['scent'] }, w: 1 })) }]);

// Reading: 3 passage
qn = 1;
const passage = (t) => `${t}\n\nA. Urban gardens have spread rapidly in many cities over the last two decades. Residents use small plots to grow vegetables, herbs and flowers.\n\nB. Researchers note that these gardens reduce local temperatures and support pollinating insects such as bees and butterflies.\n\nC. However, access to land remains limited, and many gardeners depend on temporary agreements with landowners.`;
for (const [order, n] of [[1, 13], [2, 13], [3, 14]]) {
  await part('READING', order, `Passage ${order}`, { passage: passage(`Reading Passage ${order}: City Gardens`) }, [
    { instructions: 'Do the following statements agree with the information given in the passage? Write TRUE, FALSE or NOT GIVEN.', type: 'TFNG', questions: Array.from({ length: 6 }, (_, i) => ({ p: `Statement ${i + 1}: urban gardens reduce local temperatures.`, k: { choice: ['TRUE', 'FALSE', 'NOT GIVEN'][i % 3] } })) },
    { instructions: 'Complete the sentences. Choose NO MORE THAN TWO WORDS from the passage.', type: 'SENTENCE_COMPLETION', questions: Array.from({ length: n - 6 }, (_, i) => ({ p: `Gardens support pollinating insects such as ______ (${i + 1}).`, k: { accept: ['bees', 'butterflies'] }, w: 2 })) },
  ]);
}

// Writing
await part('WRITING', 1, 'Task 1', { prompt: 'The chart below shows the number of bicycle trips per day in a city between 2000 and 2020. Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.', imageKey: put(`exam_media/${ID}/task1.png`, chart) }, [{ instructions: 'You should spend about 20 minutes on this task.', type: 'WRITING_TASK', questions: [] }]);
await part('WRITING', 2, 'Task 2', { prompt: 'Some people believe that cities should invest more in public transport than in roads. To what extent do you agree or disagree? Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.' }, [{ instructions: 'You should spend about 40 minutes on this task.', type: 'WRITING_TASK', questions: [] }]);

// Speaking
await part('SPEAKING', 1, 'Part 1: Introduction and Interview', {}, [{ instructions: 'Answer the questions about yourself.', type: 'SPEAKING_QUESTION', questions: [{ n: 1, p: 'Do you work or are you a student?' }, { n: 2, p: 'What do you like to do in your free time?' }, { n: 3, p: 'How often do you use public transport?' }] }], { prepSeconds: 0, answerSeconds: 30 });
await part('SPEAKING', 2, 'Part 2: Long Turn', { cueCard: { topic: 'Describe a place in your city that you enjoy visiting.', points: ['where it is', 'how often you go there', 'what you do there', 'and explain why you enjoy visiting it'] } }, [{ instructions: 'You will have 1 minute to prepare and then speak for 1–2 minutes.', type: 'SPEAKING_QUESTION', questions: [{ n: 1, p: 'Describe a place in your city that you enjoy visiting.' }] }], { prepSeconds: 60, answerSeconds: 120 });
await part('SPEAKING', 3, 'Part 3: Discussion', {}, [{ instructions: 'Discuss the following questions.', type: 'SPEAKING_QUESTION', questions: [{ n: 1, p: 'Why do people enjoy spending time in public places?' }, { n: 2, p: 'How could cities make public spaces more attractive?' }] }], { prepSeconds: 0, answerSeconds: 45 });

console.log('Đã tạo đề mẫu kỹ thuật', ID);
await prisma.$disconnect();
