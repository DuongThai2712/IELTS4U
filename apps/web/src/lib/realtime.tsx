'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

/**
 * Realtime Module 6 (docs/15 ý 1): Laravel Reverb qua laravel-echo + pusher-js, kênh riêng private-user.{id}.
 * Mất kết nối (hoặc máy chủ chưa bật Reverb) → phát sự kiện "poll" mỗi 5 giây để các màn tự tải lại.
 * Nhịp "ping" 60 giây/lần khi tab đang mở → trạng thái online cho bạn bè (ý 7).
 */
export type RtHandler = (payload: Record<string, unknown>) => void;
interface Badges { messages: number; notifications: number }
interface Ctx { badges: Badges; refreshBadges: () => void; on: (type: string, fn: RtHandler) => () => void; connected: boolean }

const RtCtx = createContext<Ctx>({ badges: { messages: 0, notifications: 0 }, refreshBadges: () => {}, on: () => () => {}, connected: false });
export const useRealtime = () => useContext(RtCtx);

/** Đăng ký nghe một loại sự kiện ("message.new", "poll", …) trong vòng đời component. */
export function useRealtimeEvent(type: string, fn: RtHandler) {
  const { on } = useRealtime();
  const ref = useRef(fn);
  useEffect(() => {
    ref.current = fn;
  });
  useEffect(() => on(type, (p) => ref.current(p)), [on, type]);
}

const EVENTS = ['message.new', 'message.read', 'message.deleted', 'presence.changed', 'notification.new', 'friend.added', 'friend.removed'];

export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const { me } = useAuth();
  const [badges, setBadges] = useState<Badges>({ messages: 0, notifications: 0 });
  const [connected, setConnected] = useState(false);
  const handlers = useRef(new Map<string, Set<RtHandler>>());

  const emit = useCallback((type: string, p: Record<string, unknown>) => handlers.current.get(type)?.forEach((f) => f(p)), []);
  const on = useCallback((type: string, fn: RtHandler) => {
    if (!handlers.current.has(type)) handlers.current.set(type, new Set());
    handlers.current.get(type)!.add(fn);
    return () => void handlers.current.get(type)?.delete(fn);
  }, []);
  const refreshBadges = useCallback(() => {
    api<Badges>('/me/badges').then(setBadges).catch(() => {});
  }, []);

  // Kết nối Reverb.
  useEffect(() => {
    if (!me) return;
    let echo: { leaveAllChannels?: () => void; disconnect: () => void } | null = null;
    let off = false;
    refreshBadges();
    (async () => {
      try {
        const cfg = await api<{ enabled: boolean; key: string; host: string | null; port: number; scheme: string }>('/realtime/config');
        if (!cfg.enabled || off) return;
        const [{ default: Echo }, { default: Pusher }] = await Promise.all([import('laravel-echo'), import('pusher-js')]);
        if (off) return;
        (window as unknown as { Pusher: unknown }).Pusher = Pusher;
        const tls = cfg.scheme === 'https';
        const e = new Echo({
          broadcaster: 'reverb', key: cfg.key, wsHost: cfg.host ?? window.location.hostname, wsPort: cfg.port, wssPort: cfg.port, forceTLS: tls, enabledTransports: tls ? ['wss'] : ['ws'],
          authorizer: (channel: { name: string }) => ({
            authorize: (socketId: string, cb: (err: Error | null, data: { auth: string } | null) => void) => {
              api<{ auth: string }>('/broadcasting/auth', { method: 'POST', body: { socket_id: socketId, channel_name: channel.name } }).then((d) => cb(null, d)).catch((x) => cb(x instanceof Error ? x : new Error('auth'), null));
            },
          }),
        });
        echo = e;
        const ch = e.private(`user.${me.id}`);
        EVENTS.forEach((t) => ch.listen(`.${t}`, (p: Record<string, unknown>) => {
          emit(t, p);
          if (t === 'message.new' || t === 'message.read' || t === 'notification.new') refreshBadges();
        }));
        const conn = (e.connector as unknown as { pusher: { connection: { state: string; bind: (ev: string, f: (s: { current: string }) => void) => void } } }).pusher.connection;
        conn.bind('state_change', (st) => setConnected(st.current === 'connected'));
        setConnected(conn.state === 'connected');
      } catch {
        setConnected(false);
      }
    })();
    return () => {
      off = true;
      echo?.disconnect();
      setConnected(false);
    };
  }, [me, emit, refreshBadges]);

  // Dự phòng: hỏi lại mỗi 5 giây khi không có realtime.
  useEffect(() => {
    if (!me || connected) return;
    const t = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      refreshBadges();
      emit('poll', {});
    }, 5000);
    return () => clearInterval(t);
  }, [me, connected, refreshBadges, emit]);

  // Nhịp online.
  useEffect(() => {
    if (!me) return;
    const ping = () => document.visibilityState === 'visible' && api('/realtime/ping', { method: 'POST' }).catch(() => {});
    const t = setInterval(ping, 60000);
    return () => clearInterval(t);
  }, [me]);

  return <RtCtx.Provider value={{ badges, refreshBadges, on, connected }}>{children}</RtCtx.Provider>;
}
