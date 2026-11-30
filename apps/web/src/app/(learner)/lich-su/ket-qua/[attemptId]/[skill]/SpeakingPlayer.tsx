'use client';
import { useEffect, useRef, useState } from 'react';
import s from './page.module.css';

/* eslint-disable @next/next/no-img-element */
interface Q { label: string; url: string | null; ms: number }
const mmss = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

/**
 * Trình phát của một Part (Figma 251:818 + danh sách 251:825…): các bản ghi từng câu được phát nối tiếp
 * như một băng liền; mỗi dòng "Câu hỏi n" hiện mốc thời gian bắt đầu, bấm vào để tua tới câu đó.
 */
export function SpeakingPlayer({ questions }: { questions: Q[] }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [idx, setIdx] = useState(0);
  const [cur, setCur] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [vol, setVol] = useState(0.85);
  const pendingSeek = useRef<number | null>(null);
  const autoplay = useRef(false);

  const lens = questions.map((q) => (q.url ? q.ms / 1000 : 0));
  const offs = lens.reduce<number[]>((a, _, i) => [...a, i ? a[i - 1] + lens[i - 1] : 0], []);
  const total = lens.reduce((a, b) => a + b, 0);
  const pos = (offs[idx] ?? 0) + cur;

  useEffect(() => {
    if (audio.current) audio.current.volume = vol;
  }, [vol]);

  const go = (i: number, at = 0, play = true) => {
    const next = questions.findIndex((q, j) => j >= i && q.url);
    if (next < 0) {
      setPlaying(false);
      return;
    }
    autoplay.current = play;
    if (next === idx && audio.current) {
      audio.current.currentTime = next === i ? at : 0;
      if (play) void audio.current.play();
      return;
    }
    pendingSeek.current = next === i ? at : 0;
    setCur(0);
    setIdx(next);
  };

  const toggle = () => {
    const a = audio.current;
    if (!a || !total) return;
    if (playing) a.pause();
    else if (!questions[idx]?.url) go(idx);
    else void a.play();
  };

  const seekTo = (t: number) => {
    let i = offs.findIndex((o, j) => t >= o && t < o + lens[j]);
    if (i < 0) i = questions.length - 1;
    go(i, t - offs[i], playing);
  };

  return (
    <>
      <div className={s.player}>
        <button type="button" className={s.play} onClick={toggle} aria-label={playing ? 'Tạm dừng' : 'Phát'} disabled={!total}>
          {playing ? <span className={s.pause} aria-hidden="true" /> : <img src="/figma/m1/d-sp-play.svg" alt="" width={40} height={36} />}
        </button>
        <input
          type="range"
          className={s.track}
          min={0}
          max={total || 1}
          step={0.1}
          value={Math.min(pos, total)}
          onChange={(e) => seekTo(Number(e.target.value))}
          style={{ ['--p' as string]: `${total ? (pos / total) * 100 : 0}%` }}
          aria-label="Tua bản ghi"
        />
        <span className={s.time}>{mmss(pos)}</span>
        <img src="/figma/m1/d-sp-vol.svg" alt="" width={17} height={15} />
        <input type="range" className={s.vol} min={0} max={1} step={0.05} value={vol} onChange={(e) => setVol(Number(e.target.value))} style={{ ['--p' as string]: `${vol * 100}%` }} aria-label="Âm lượng" />
        <audio
          ref={audio}
          src={questions[idx]?.url ?? undefined}
          preload="metadata"
          onLoadedMetadata={(e) => {
            if (pendingSeek.current !== null) {
              e.currentTarget.currentTime = pendingSeek.current;
              pendingSeek.current = null;
            }
            if (autoplay.current) void e.currentTarget.play();
          }}
          onTimeUpdate={(e) => setCur(Math.min(e.currentTarget.currentTime, lens[idx] || e.currentTarget.currentTime))}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => (idx + 1 < questions.length ? go(idx + 1) : (setPlaying(false), (autoplay.current = false)))}
        />
      </div>
      <ul className={s.qList}>
        {questions.map((q, i) => (
          <li key={i}>
            <button type="button" onClick={() => go(i)} disabled={!q.url} className={i === idx && playing ? s.qOn : undefined}>
              <span><img src="/figma/m1/d-sp-tri.svg" alt="" width={20} height={20} />{q.label}{!q.url && ' (không có bản ghi)'}</span>
              <span>{mmss(offs[i])}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
