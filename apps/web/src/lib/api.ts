// Gọi API cùng origin (/api/v1, proxy bởi Next). Access token chỉ giữ trong bộ nhớ, không lưu localStorage.
export interface ApiErrorBody {
  code: string;
  message: string;
  details?: { fields?: Record<string, string>; retry_after_seconds?: number; [k: string]: unknown };
}

export class ApiError extends Error {
  constructor(public status: number, public body: ApiErrorBody) {
    super(body.message);
  }
  get code() {
    return this.body.code;
  }
  get fields() {
    return this.body.details?.fields ?? {};
  }
}

let accessToken: string | null = null;
let onSessionEnded: ((reason: string) => void) | null = null;
let refreshing: Promise<boolean> | null = null;

export const setAccessToken = (t: string | null) => {
  accessToken = t;
};
export const setSessionEndedHandler = (fn: (reason: string) => void) => {
  onSessionEnded = fn;
};

function csrf(): string {
  const m = document.cookie.match(/(?:^|;\s*)csrf=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : '';
}

/** Xoay vòng refresh token. Gộp các lần gọi đồng thời thành một. */
export function refreshAccess(): Promise<boolean> {
  refreshing ??= (async () => {
    try {
      const res = await fetch('/api/v1/auth/refresh', { method: 'POST', credentials: 'same-origin', headers: { 'X-CSRF-Token': csrf() } });
      if (!res.ok) return false;
      const json = (await res.json()) as { access_token: string };
      accessToken = json.access_token;
      return true;
    } catch {
      return false;
    } finally {
      setTimeout(() => (refreshing = null), 0);
    }
  })();
  return refreshing;
}

export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown; csrf?: boolean; retry?: boolean; headers?: Record<string, string> } = {}): Promise<T> {
  const headers: Record<string, string> = { ...(init.headers ?? {}) };
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  if (init.csrf) headers['X-CSRF-Token'] = csrf();
  const res = await fetch(`/api/v1${path}`, {
    method: init.method ?? 'GET',
    headers,
    credentials: 'same-origin',
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  if (res.status === 204) return undefined as T;
  const json = await res.json().catch(() => null);
  if (res.ok) return json as T;

  const body: ApiErrorBody = json?.error ?? { code: 'NETWORK', message: 'Đã xảy ra lỗi. Vui lòng thử lại.' };
  if (res.status === 401 && init.retry !== false && accessToken && (body.code === 'TOKEN_EXPIRED' || body.code === 'TOKEN_STALE')) {
    if (await refreshAccess()) return api<T>(path, { ...init, retry: false });
  }
  if (res.status === 401 && accessToken && (body.code === 'SESSION_REVOKED' || body.code === 'TOKEN_EXPIRED' || body.code === 'TOKEN_STALE')) {
    accessToken = null;
    onSessionEnded?.(body.code);
  }
  throw new ApiError(res.status, body);
}

/** Mã thiết bị ngẫu nhiên cho mỗi trình duyệt — dùng cho quy tắc tối đa 3 thiết bị. */
export function deviceInfo(): { fingerprint: string; name: string } {
  let fp = '';
  try {
    fp = localStorage.getItem('ielts4u.device') ?? '';
    if (!fp) {
      fp = crypto.randomUUID();
      localStorage.setItem('ielts4u.device', fp);
    }
  } catch {
    fp = crypto.randomUUID();
  }
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Trình duyệt';
  const os = /Windows/.test(ua) ? 'Windows' : /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'Khác';
  return { fingerprint: fp, name: `${browser} · ${os}` };
}

/** Tải tệp (vd. xuất Excel SCR12): GET có xác thực, trả Blob. */
export async function apiDownload(path: string): Promise<{ blob: Blob; filename: string }> {
  const go = () => fetch(`/api/v1${path}`, { credentials: 'same-origin', headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {} });
  let res = await go();
  if (res.status === 401 && (await refreshAccess())) res = await go();
  if (!res.ok) {
    const body = ((await res.json().catch(() => null))?.error ?? { code: 'HTTP_ERROR', message: 'Đã xảy ra lỗi' }) as ApiErrorBody;
    throw new ApiError(res.status, body);
  }
  const cd = res.headers.get('content-disposition') ?? '';
  const filename = /filename="?([^";]+)"?/.exec(cd)?.[1] ?? 'export.xlsx';
  return { blob: await res.blob(), filename };
}

/** POST /uploads (multipart). purpose: avatar | handwriting | speaking_answer | chat_attachment. */
export async function apiUpload(purpose: string, file: Blob, name: string): Promise<{ upload_id: string; mime: string; size: number }> {
  const go = () => {
    const fd = new FormData();
    fd.set('purpose', purpose);
    fd.set('file', file, name);
    return fetch('/api/v1/uploads', { method: 'POST', credentials: 'same-origin', headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {}, body: fd });
  };
  let res = await go();
  if (res.status === 401 && (await refreshAccess())) res = await go();
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, (json?.error ?? { code: 'HTTP_ERROR', message: 'Không tải được tệp' }) as ApiErrorBody);
  return json;
}

/** POST trả về luồng SSE (trợ lý A-IELTS). Gọi onEvent cho từng sự kiện `event: x / data: {...}`. */
export async function apiStream(path: string, body: unknown, onEvent: (event: string, data: Record<string, unknown>) => void, signal?: AbortSignal): Promise<void> {
  const go = () =>
    fetch(`/api/v1${path}`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream', ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
      body: JSON.stringify(body),
      signal,
    });
  let res = await go();
  if (res.status === 401 && (await refreshAccess())) res = await go();
  if (!res.ok || !res.body) {
    const json = await res.json().catch(() => null);
    throw new ApiError(res.status, (json?.error ?? { code: 'HTTP_ERROR', message: 'Không gửi được tin nhắn' }) as ApiErrorBody);
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += value;
    let i: number;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const chunk = buf.slice(0, i);
      buf = buf.slice(i + 2);
      const ev = chunk.match(/^event: (.*)$/m)?.[1] ?? 'message';
      const data = chunk.match(/^data: (.*)$/m)?.[1];
      if (data) onEvent(ev, JSON.parse(data));
    }
  }
}

/** PUT thân nhị phân (tải video theo phần, Module 2). */
export async function apiPutBinary<T = unknown>(path: string, data: Blob): Promise<T> {
  const go = () => fetch(`/api/v1${path}`, { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/octet-stream', ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) }, body: data });
  let res = await go();
  if (res.status === 401 && (await refreshAccess())) res = await go();
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, (json?.error ?? { code: 'HTTP_ERROR', message: 'Tải lên thất bại' }) as ApiErrorBody);
  return json as T;
}
