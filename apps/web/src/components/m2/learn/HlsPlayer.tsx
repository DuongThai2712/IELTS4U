'use client';
import { useEffect, useRef } from 'react';

/** Trình phát HLS: Safari phát trực tiếp, trình duyệt khác dùng hls.js. Báo vị trí xem để lưu tiến độ. */
export function HlsPlayer({ src, subtitle, start, onProgress, className }: { src: string; subtitle: string | null; start: number | null; onProgress: (sec: number, ended: boolean) => void; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const report = useRef(onProgress);
  report.current = onProgress;

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    let destroy: (() => void) | null = null;
    if (v.canPlayType('application/vnd.apple.mpegurl')) {
      v.src = src;
    } else {
      void import('hls.js').then(({ default: Hls }) => {
        if (!Hls.isSupported()) return;
        const hls = new Hls();
        hls.loadSource(src);
        hls.attachMedia(v);
        destroy = () => hls.destroy();
      });
    }
    const seek = () => { if (start && start < (v.duration || Infinity) - 5) v.currentTime = start; };
    v.addEventListener('loadedmetadata', seek, { once: true });
    let last = 0;
    const tick = () => {
      if (Math.abs(v.currentTime - last) >= 15) {
        last = v.currentTime;
        report.current(Math.floor(v.currentTime), false);
      }
    };
    const ended = () => report.current(Math.floor(v.duration || v.currentTime), true);
    const pause = () => report.current(Math.floor(v.currentTime), false);
    v.addEventListener('timeupdate', tick);
    v.addEventListener('ended', ended);
    v.addEventListener('pause', pause);
    return () => {
      v.removeEventListener('timeupdate', tick);
      v.removeEventListener('ended', ended);
      v.removeEventListener('pause', pause);
      destroy?.();
    };
  }, [src, start]);

  return (
    <video ref={ref} className={className} controls playsInline preload="metadata" crossOrigin="anonymous">
      {subtitle && <track kind="subtitles" src={subtitle} srcLang="vi" label="Phụ đề" default />}
    </video>
  );
}
