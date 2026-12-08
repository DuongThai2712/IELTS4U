'use client';
/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/Button';
import { api, apiUpload, ApiError } from '@/lib/api';
import s from './AvatarCropper.module.css';

const BOX = 500; // vùng cắt vuông 500×500 (133:1253)
const OUT = 512; // ảnh lưu: 512×512 PNG
export const AVATAR_TYPES = ['image/jpeg', 'image/png'];
export const AVATAR_MAX = 2 * 1024 * 1024;

/** Kiểm tra trước khi mở MD06 (dòng cảnh báo của Figma: "Ảnh phải là JPG/ PNG, tối đa 2 MB"). */
export function avatarFileError(f: File): string | null {
  if (!AVATAR_TYPES.includes(f.type)) return 'Ảnh phải là JPG hoặc PNG.';
  if (f.size > AVATAR_MAX) return 'Ảnh vượt quá 2 MB.';
  return null;
}

/**
 * MD06 · Cắt ảnh đại diện (133:1234): kéo ảnh trong vùng vuông, thanh "Thu nhỏ — Phóng to" để zoom,
 * vòng "Xem trước" cập nhật theo vùng cắt. Xác nhận → cắt 512×512 bằng canvas → tải lên (avatar) → PUT /me/avatar.
 */
export function AvatarCropper({ file, onClose, onSaved }: { file: File; onClose: () => void; onSaved: () => void }) {
  const [src, setSrc] = useState<string | null>(null);
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const img = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [busy, onClose]);

  // Tỉ lệ cơ bản: cạnh ngắn của ảnh vừa khít vùng cắt (ảnh luôn phủ kín vùng vuông).
  const base = nat ? BOX / Math.min(nat.w, nat.h) : 1;
  const scale = base * zoom;
  const clamp = useCallback((p: { x: number; y: number }, sc = scale) => {
    if (!nat) return p;
    const mx = Math.max(0, (nat.w * sc - BOX) / 2);
    const my = Math.max(0, (nat.h * sc - BOX) / 2);
    return { x: Math.min(mx, Math.max(-mx, p.x)), y: Math.min(my, Math.max(-my, p.y)) };
  }, [nat, scale]);
  const setZ = (z: number) => {
    setZoom(z);
    setPos((p) => clamp(p, base * z));
  };

  const onDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (d) setPos(clamp({ x: d.px + e.clientX - d.x, y: d.py + e.clientY - d.y }));
  };
  const onKey = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 20 : 5;
    const m: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    if (m[e.key]) {
      e.preventDefault();
      setPos((p) => clamp({ x: p.x + m[e.key][0], y: p.y + m[e.key][1] }));
    }
  };

  /** Hình ảnh trong vùng cắt: tâm ảnh lệch pos so với tâm vùng. */
  const style = nat ? { width: nat.w * scale, height: nat.h * scale, left: BOX / 2 - (nat.w * scale) / 2 + pos.x, top: BOX / 2 - (nat.h * scale) / 2 + pos.y } : undefined;

  const confirm = async () => {
    if (!nat || !img.current) return;
    setBusy(true);
    setErr(null);
    try {
      const c = document.createElement('canvas');
      c.width = OUT;
      c.height = OUT;
      const ctx = c.getContext('2d')!;
      const sx = (nat.w * scale / 2 - BOX / 2 - pos.x) / scale;
      const sy = (nat.h * scale / 2 - BOX / 2 - pos.y) / scale;
      ctx.drawImage(img.current, sx, sy, BOX / scale, BOX / scale, 0, 0, OUT, OUT);
      const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('canvas'))), 'image/png'));
      const up = await apiUpload('avatar', blob, 'avatar.png');
      await api('/me/avatar', { method: 'PUT', body: { upload_id: up.upload_id } });
      onSaved();
    } catch (x) {
      setErr(x instanceof ApiError ? x.message : 'Không lưu được ảnh. Vui lòng thử lại.');
      setBusy(false);
    }
  };

  const pv = 100 / BOX; // tỉ lệ vòng xem trước 100px
  return createPortal(
    <div className={s.page} role="dialog" aria-modal="true" aria-labelledby="md06-title">
      <div className={s.stage}>
        <button type="button" className={s.close} onClick={onClose} disabled={busy} aria-label="Đóng">
          <img src="/figma/md06/close.svg" alt="" width={47} height={45} />
        </button>
        <h2 id="md06-title" className={s.title}>CẮT ẢNH ĐẠI DIỆN</h2>
        <div className={s.box} tabIndex={0} onKeyDown={onKey} aria-label="Vùng cắt vuông, kéo để di chuyển ảnh, phím mũi tên để dịch">
          {src && (
            <img ref={img} src={src} alt="" className={s.img} style={style} draggable={false}
              onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
              onPointerDown={onDown} onPointerMove={onMove} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)} />
          )}
          {!nat && <span className={s.hint}>Vùng cắt vuông - kéo/zoom</span>}
        </div>
        <input type="range" className={s.zoom} min={1} max={3} step={0.01} value={zoom} onChange={(e) => setZ(Number(e.target.value))} aria-label="Thu nhỏ – Phóng to" disabled={!nat} />
        <p className={s.zoomLabel}>Thu nhỏ ───── Phóng to</p>
        <div className={s.preview}>
          {src && nat && style && (
            <img src={src} alt="" style={{ width: style.width * pv, height: style.height * pv, left: style.left * pv, top: style.top * pv }} />
          )}
          {!nat && <span>Xem trước</span>}
        </div>
        <p className={s.warn} role={err ? 'alert' : undefined}>
          <img src="/figma/md06/warning.svg" alt="" width={25} height={25} />
          <span className={err ? s.error : undefined}>{err ?? 'Ảnh phải là JPG/ PNG, tối đa 2 MB'}</span>
        </p>
        <button type="button" className={s.cancel} onClick={onClose} disabled={busy}>Hủy</button>
        <div className={s.ok}><Button onClick={() => void confirm()} loading={busy} disabled={!nat}>Xác nhận</Button></div>
      </div>
    </div>,
    document.body,
  );
}
