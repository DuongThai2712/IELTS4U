'use client';
import { useEffect, useRef, useState } from 'react';
import s from './AudioPlayer.module.css';

/* eslint-disable @next/next/no-img-element */
const mmss = (t: number) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/** Listening. singlePlay (Simulation / Full Test): phát 1 lần, không tua, không dừng — như Inspera. */
export function AudioPlayer({ src, singlePlay }: { src: string; singlePlay: boolean }) {
  const a = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [t, setT] = useState(0);
  const [d, setD] = useState(0);
  const [vol, setVol] = useState(0.85);
  useEffect(() => {
    if (a.current) a.current.volume = vol;
  }, [vol]);
  const toggle = () => {
    const el = a.current;
    if (!el) return;
    if (el.paused) void el.play();
    else if (!singlePlay) el.pause();
  };
  const skip = (sec: number) => a.current && (a.current.currentTime = Math.max(0, Math.min(d, a.current.currentTime + sec)));
  const pct = d ? (t / d) * 100 : 0;
  return (
    <div className={s.row}>
      <audio
        ref={a}
        src={src}
        preload="auto"
        onPlay={() => (setPlaying(true), setStarted(true))}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setT(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setD(e.currentTarget.duration || 0)}
        onEnded={() => setPlaying(false)}
      />
      <div className={s.left}>
        <div className={s.controls}>
          <img src="/figma/m1/player-controls.svg" alt="" />
          <button type="button" className={s.ctl} style={{ left: 0 }} onClick={() => skip(-5)} disabled={singlePlay} aria-label="Lùi 5 giây" />
          <button type="button" className={`${s.ctl} ${playing ? '' : s.paused}`} style={{ left: 40 }} onClick={toggle} disabled={singlePlay && started} aria-label={playing ? 'Tạm dừng' : 'Phát'} />
          <button type="button" className={s.ctl} style={{ left: 80 }} onClick={() => skip(5)} disabled={singlePlay} aria-label="Tua 5 giây" />
        </div>
        <span className={s.time}>{mmss(t)}</span>
      </div>
      <input type="range" className={`${s.range} ${s.track}`} min={0} max={d || 1} step={0.1} value={t} disabled={singlePlay} onChange={(e) => a.current && (a.current.currentTime = Number(e.target.value))} aria-label="Vị trí audio" style={{ ['--p' as string]: `${pct}%` }} />
      <div className={s.vol}>
        <img src="/figma/m1/player-volume.svg" alt="" width={17.38} height={15.15} />
        <input type="range" className={`${s.range} ${s.volRange}`} min={0} max={1} step={0.05} value={vol} onChange={(e) => setVol(Number(e.target.value))} aria-label="Âm lượng" style={{ ['--p' as string]: `${vol * 100}%` }} />
      </div>
    </div>
  );
}
