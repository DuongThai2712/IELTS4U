'use client';
import { useEffect, useRef, useState } from 'react';
import s from './page.module.css';

/* eslint-disable @next/next/no-img-element */
const mmss = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

/**
 * Trình phát bản ghi của MỘT câu hỏi (chủ dự án chọn "mỗi câu một trình phát riêng", vòng 21).
 * Dùng lại thanh phát của Figma 251:818 và dòng "Câu hỏi n" của 251:825.
 */
export function SpeakingPlayer({ label, url, ms }: { label: string; url: string | null; ms: number }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [cur, setCur] = useState(0);
  const [dur, setDur] = useState(ms / 1000);
  const [playing, setPlaying] = useState(false);
  const [vol, setVol] = useState(0.85);

  useEffect(() => {
    if (audio.current) audio.current.volume = vol;
  }, [vol]);

  const toggle = () => {
    const a = audio.current;
    if (!a) return;
    if (playing) a.pause();
    else void a.play();
  };

  return (
    <div className={s.qItem}>
      <p className={s.qLabel}>
        <span><img src="/figma/m1/d-sp-tri.svg" alt="" width={20} height={20} />{label}</span>
        <span>{url ? mmss(dur) : 'Không có bản ghi'}</span>
      </p>
      {url && (
        <div className={s.player}>
          <button type="button" className={s.play} onClick={toggle} aria-label={playing ? `Tạm dừng ${label}` : `Phát ${label}`}>
            {playing ? <span className={s.pause} aria-hidden="true" /> : <img src="/figma/m1/d-sp-play.svg" alt="" width={40} height={36} />}
          </button>
          <input
            type="range"
            className={s.track}
            min={0}
            max={dur || 1}
            step={0.1}
            value={Math.min(cur, dur || 1)}
            onChange={(e) => {
              if (audio.current) audio.current.currentTime = Number(e.target.value);
            }}
            style={{ ['--p' as string]: `${dur ? (cur / dur) * 100 : 0}%` }}
            aria-label={`Tua ${label}`}
          />
          <span className={s.time}>{mmss(cur)}</span>
          <img src="/figma/m1/d-sp-vol.svg" alt="" width={17} height={15} />
          <input type="range" className={s.vol} min={0} max={1} step={0.05} value={vol} onChange={(e) => setVol(Number(e.target.value))} style={{ ['--p' as string]: `${vol * 100}%` }} aria-label="Âm lượng" />
          <audio
            ref={audio}
            src={url}
            preload="metadata"
            onLoadedMetadata={(e) => Number.isFinite(e.currentTarget.duration) && setDur(e.currentTarget.duration)}
            onTimeUpdate={(e) => setCur(e.currentTarget.currentTime)}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => setPlaying(false)}
          />
        </div>
      )}
    </div>
  );
}
