'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, refreshAccess, setAccessToken, setSessionEndedHandler } from './api';

export type Role = 'USER' | 'CONTRIBUTOR' | 'MODERATOR' | 'ADMIN';
export interface Me {
  id: string;
  user_code: string;
  email: string;
  full_name: string;
  display_name: string;
  birth_date: string | null;
  bio: string | null;
  avatar_url: string | null;
  role: Role;
  created_at: string;
}

interface AuthState {
  me: Me | null;
  ready: boolean;
  signedIn: (accessToken: string) => Promise<Me>;
  reload: () => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);

  const reload = useCallback(async () => {
    setMe(await api<Me>('/me'));
  }, []);

  useEffect(() => {
    setSessionEndedHandler((reason) => {
      setMe(null);
      // Phiên bị thay bởi thiết bị khác → về SCR02 kèm thông báo (ST05).
      router.replace(reason === 'SESSION_REVOKED' ? '/dang-nhap?ly-do=thiet-bi-khac' : '/dang-nhap');
    });
    (async () => {
      if (await refreshAccess()) {
        try {
          await reload();
        } catch {
          /* bỏ qua */
        }
      }
      setReady(true);
    })();
  }, [reload, router]);

  const signedIn = useCallback(async (token: string) => {
    setAccessToken(token);
    const m = await api<Me>('/me');
    setMe(m);
    return m;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST', csrf: true });
    } finally {
      setAccessToken(null);
      setMe(null);
      router.replace('/');
    }
  }, [router]);

  const value = useMemo(() => ({ me, ready, signedIn, reload, logout }), [me, ready, signedIn, reload, logout]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth ngoài AuthProvider');
  return v;
}
