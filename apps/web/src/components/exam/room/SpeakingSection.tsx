'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { api, apiUpload, ApiError } from '@/lib/api';
import type { AttemptView } from '@/lib/attempt';
import s from './SpeakingSection.module.css';

/* eslint-disable @next/next/no-img-element */
const I = (n: string) => `/figma/m1/${n}.svg`;
const mmss = (t: number) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/** Ghi âm bằng MediaRecorder (WebM/Opus trên Chrome, MP4 trên Safari). */
function useRecorder() {
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const started = useRef(0);
  const [on, setOn] = useState(false);
  async function start() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((m) => MediaRecorder.isTypeSupported(m));
    const r = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    chunks.current = [];
    r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    r.start(250);
    rec.current = r;
    started.current = Date.now();
    setOn(true);
  }
  function stop(): Promise<{ blob: Blob; ms: number } | null> {
    const r = rec.current;
    if (!r || r.state === 'inactive') return Promise.resolve(null);
    return new Promise((res) => {
      r.onstop = () => {
        r.stream.getTracks().forEach((t) => t.stop());
        setOn(false);
        res({ blob: new Blob(chunks.current, { type: r.mimeType || 'audio/webm' }), ms: Date.now() - started.current });
      };
      r.stop();
    });
  }
  useEffect(() => () => rec.current?.stream.getTracks().forEach((t) => t.stop()), []);
  return { on, start, stop };
}

function Bar({ p }: { p: number }) {
  return (
    <span className={s.bar}>
      <i style={{ width: `${p}%` }} />
      <b style={{ left: `${p}%` }} />
    </span>
  );
}

/** Bước kiểm tra tai nghe và micro — chạy hoàn toàn ở trình duyệt (docs/02 mục 4.4). */
function DeviceCheck({ onReady }: { onReady: () => void }) {
  const audio = useRef<HTMLAudioElement>(null);
  const play = useRef<HTMLAudioElement>(null);
  const r = useRecorder();
  const [headOk, setHeadOk] = useState(false);
  const [micOk, setMicOk] = useState(false);
  const [t1, setT1] = useState({ t: 0, d: 0 });
  const [t2, setT2] = useState({ t: 0, d: 0 });
  const [clip, setClip] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const ready = headOk && micOk;
  async function rec() {
    setErr('');
    try {
      if (r.on) {
        const out = await r.stop();
        if (out) setClip(URL.createObjectURL(out.blob));
      } else await r.start();
    } catch {
      setErr('Không truy cập được micro. Hãy cho phép trình duyệt dùng micro rồi thử lại.');
    }
  }
  return (
    <div className={s.check}>
      <h1 className={s.title}>IELTS SPEAKING TEST</h1>
      <div className={s.dot} style={{ top: 220 }}>
        <img src={I(headOk ? 'sp-step-done' : 'sp-step-circle')} alt="" />
        {headOk && <img src={I('sp-tick')} alt="" className={s.inner} />}
      </div>
      <span className={s.vline} style={{ top: 280, height: 175 }} />
      <div className={s.dot} style={{ top: micOk ? 460 : 455 }}>
        <img src={I(micOk ? 'sp-step-done' : 'sp-step-ring')} alt="" />
        <img src={I(micOk ? 'sp-tick' : 'sp-mic')} alt="" className={s.inner} />
      </div>
      <span className={s.vline} style={{ top: 516, height: 301 }} />
      <div className={s.dot} style={{ top: 817 }}>
        <img src={I('sp-step-ring')} alt="" />
        <img src={I('sp-spinner')} alt="" className={s.inner} />
      </div>

      <section className={s.step} style={{ top: 220 }}>
        <p className={s.stepTitle}>1. Headphone check</p>
        <p className={s.desc}>Make sure your headphone&apos;s audio is good enough before taking the test. Please click on the icon<img src={I('sp-play-sm')} alt="" /> to check the sound quality</p>
        <div className={s.box}>
          <audio ref={audio} src="/audio/sound-check.mp3" preload="auto" onTimeUpdate={(e) => setT1({ t: e.currentTarget.currentTime, d: e.currentTarget.duration || 0 })} onEnded={() => setHeadOk(true)} onLoadedMetadata={(e) => setT1({ t: 0, d: e.currentTarget.duration })} />
          <button type="button" className={s.iconBtn} onClick={() => void audio.current?.play()} aria-label="Phát âm thanh thử"><img src={I('sp-play')} alt="" /></button>
          <Bar p={t1.d ? (t1.t / t1.d) * 100 : 0} />
          <span className={s.time}>{mmss(Math.max(0, t1.d - t1.t))}</span>
        </div>
      </section>

      <section className={s.step} style={{ top: 455, left: 250, width: 1039, alignItems: 'center' }}>
        <p className={s.stepTitle} style={{ alignSelf: 'flex-start' }}>2. Microphone check</p>
        <p className={s.desc}>Make sure your microphone works well before taking the test. Please click on the icon Record<img src={I('sp-rec-sm')} alt="" /> and read out loud the below text then click on icon<img src={I('sp-play-inline')} alt="" /> to listen again</p>
        <div className={s.read}>
          <p>Please read out lound: </p>
          <q>I love English. My English is great and I practice it everyday!</q>
        </div>
        <div className={`${s.box} ${s.boxRec}`} style={{ width: 1039 }}>
          <button type="button" className={`${s.iconBtn} ${r.on ? s.recording : ''}`} onClick={rec} aria-pressed={r.on} aria-label={r.on ? 'Dừng ghi âm' : 'Ghi âm'}><img src={I('sp-rec')} alt="" /></button>
          <span className={s.rec}>REC</span>
          {clip ? (
            <>
              <audio ref={play} src={clip} onTimeUpdate={(e) => setT2({ t: e.currentTarget.currentTime, d: Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0 })} onEnded={() => setMicOk(true)} />
              <button type="button" className={s.iconBtn} onClick={() => void play.current?.play()} aria-label="Nghe lại"><img src={I('sp-play')} alt="" /></button>
              <Bar p={t2.d ? (t2.t / t2.d) * 100 : 0} />
              <span className={s.time}>{mmss(Math.max(0, t2.d - t2.t))}</span>
            </>
          ) : (
            <span className={s.recLine} />
          )}
        </div>
        {err && <p className={s.err} role="alert">{err}</p>}
      </section>

      <section className={s.step} style={{ top: 817, left: 250 }}>
        <p className={s.stepTitle}>3. Chuẩn bị phần thi Nói</p>
        <p className={`${s.desc} ${ready ? s.ready : ''}`}>{ready ? 'Thiết bị đã sẵn sàng. Bấm “I’m ready, go now!” để nhận câu hỏi đầu tiên.' : 'Kiểm tra micro và tai nghe. Câu hỏi sẽ hiện trên màn hình; bạn ghi âm câu trả lời cho từng câu.'}</p>
      </section>
      {ready && <button type="button" className={s.go} onClick={onReady}>I’M READY. GO NOW!</button>}
    </div>
  );
}

const PART_SUB: Record<number, string> = { 1: 'Introduction and interview', 2: 'Topic', 3: 'Discussion' };

/** Đọc câu hỏi bằng giọng máy của trình duyệt ("Câu hỏi được đọc tự động"). */
function speak(text: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-GB';
  u.rate = 0.95;
  window.speechSynthesis.speak(u);
}

/** SCR22 Speaking: kiểm tra thiết bị → câu hỏi ghi sẵn từng câu → ghi âm → MD05. */
export function SpeakingSection({ view, onFinish }: { view: AttemptView; onFinish: () => void }) {
  const items = useMemo(() => view.section.parts.flatMap((p) => { const qs = p.groups.flatMap((g) => g.questions); return qs.map((q, i) => ({ p, q, i, n: qs.length })); }), [view]);
  const done = useMemo(() => new Set(view.recordings.map((r) => r.question_id)), [view]);
  const [phase, setPhase] = useState<'check' | 'test'>(view.recordings.length ? 'test' : 'check');
  const [idx, setIdx] = useState(() => Math.min(items.findIndex((x) => !done.has(x.q.id)) >= 0 ? items.findIndex((x) => !done.has(x.q.id)) : items.length - 1, items.length - 1));
  const [saved, setSaved] = useState<Set<string>>(done);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const r = useRecorder();
  const cur = items[idx];

  useEffect(() => {
    if (phase === 'test' && cur) speak(cur.p.order === 2 ? cur.p.stimulus.cueCard?.topic ?? cur.q.prompt : cur.q.prompt);
  }, [phase, cur]);

  if (phase === 'check') return <DeviceCheck onReady={() => setPhase('test')} />;
  if (!cur) return null;

  async function save(out: { blob: Blob; ms: number }) {
    const ext = out.blob.type.includes('mp4') ? 'm4a' : 'webm';
    const up = await apiUpload('speaking_answer', out.blob, `answer-${cur.q.id}.${ext}`);
    await api(`/attempts/${view.attempt_id}/speaking/${cur.q.id}/recording`, { method: 'PUT', body: { upload_id: up.upload_id, duration_ms: out.ms } });
    setSaved((x) => new Set(x).add(cur.q.id));
  }
  async function mic() {
    setErr('');
    try {
      if (r.on) {
        const out = await r.stop();
        if (out) {
          setBusy(true);
          await save(out);
        }
      } else await r.start();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Không ghi âm / lưu được câu trả lời. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }
  async function next() {
    setErr('');
    setBusy(true);
    try {
      if (r.on) {
        const out = await r.stop();
        if (out) await save(out);
      }
      window.speechSynthesis?.cancel();
      if (idx + 1 < items.length) setIdx(idx + 1);
      else onFinish();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Không lưu được câu trả lời. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }

  const part2 = cur.p.order === 2;
  const y = part2 ? 477 : 452;
  return (
    <div className={s.q}>
      <h1 className={s.partTitle}><b>PART {cur.p.order}: </b><span>{PART_SUB[cur.p.order] ?? cur.p.title}</span></h1>
      {part2 ? (
        <>
          <div className={`${s.card} ${s.cardL}`}><p className={s.qText}>Câu hỏi được đọc tự động.<br />Bạn có {Math.round((cur.p.timing?.prepSeconds ?? 60) / 60)} phút chuẩn bị và {Math.round((cur.p.timing?.answerSeconds ?? 120) / 60)} phút để nói.</p></div>
          <div className={`${s.card} ${s.cardR}`}>
            <p className={s.cueTitle}>Đề bài</p>
            <p className={s.cueTopic}>{cur.p.stimulus.cueCard?.topic ?? cur.q.prompt}</p>
            <ul className={s.cue} aria-label="Những điểm gợi ý để nói">
              {(cur.p.stimulus.cueCard?.points ?? []).map((x) => <li key={x}>{x}</li>)}
            </ul>
          </div>
        </>
      ) : (
        <div className={`${s.card} ${s.cardMid}`}><p className={s.qText}>Câu {cur.i + 1}/{cur.n}<br />{cur.q.prompt}</p></div>
      )}
      <button type="button" className={`${s.mic} ${r.on ? s.recording : ''}`} style={{ top: y }} onClick={mic} disabled={busy} aria-pressed={r.on} aria-label={r.on ? 'Dừng ghi âm' : saved.has(cur.q.id) ? 'Ghi âm lại' : 'Bắt đầu ghi âm'}>
        <img src={I('sp-big-ring')} alt="" />
        <img src={I('sp-mic-filled')} alt="" />
      </button>
      <p className={s.state} style={{ top: y + 112 }} role="status">{r.on ? 'Đang ghi âm…' : busy ? 'Đang lưu…' : saved.has(cur.q.id) ? 'Đã lưu câu trả lời' : ''}</p>
      <button type="button" className={s.next} style={{ top: y + 151 }} onClick={next} disabled={busy}>Next question</button>
      {err && <p className={`${s.state} ${s.err}`} style={{ top: y + 215 }} role="alert">{err}</p>}
    </div>
  );
}
