import type { ErrorCode, ErrorResponse } from '@treino/contracts';

/** Single HTTP client. Always same-origin `/api/*` (proxied to the API by Next rewrites). */

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode | 'NETWORK_ERROR',
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
  get isNetwork() {
    return this.code === 'NETWORK_ERROR';
  }
}

type AuthListener = () => void;
const authListeners = new Set<AuthListener>();
/** Called when the session can't be renewed (refresh failed). */
export function onAuthRequired(fn: AuthListener) {
  authListeners.add(fn);
  return () => authListeners.delete(fn);
}

let refreshing: Promise<boolean> | null = null;

/** Rotates the tokens once; concurrent callers share the same attempt. */
export function refreshSession(): Promise<boolean> {
  refreshing ??= fetch('/api/auth/refresh', { method: 'POST', credentials: 'same-origin' })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => {
      setTimeout(() => (refreshing = null), 0);
    });
  return refreshing;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  /** default true: on 401, refresh once and retry */
  retryAuth?: boolean;
}

async function parseError(res: Response): Promise<ApiError> {
  let body: Partial<ErrorResponse> | null = null;
  try {
    body = (await res.json()) as ErrorResponse;
  } catch {
    /* ignore */
  }
  return new ApiError(
    res.status,
    body?.error?.code ?? (res.status === 401 ? 'UNAUTHENTICATED' : 'INTERNAL_ERROR'),
    body?.error?.message ?? `Erro ${res.status}`,
  );
}

export async function apiRequest<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, signal, retryAuth = true } = opts;
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
      cache: 'no-store',
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ApiError(0, 'NETWORK_ERROR', 'Sem conexão');
  }

  if (res.status === 401 && retryAuth && !path.startsWith('/auth/')) {
    if (await refreshSession()) return apiRequest<T>(path, { ...opts, retryAuth: false });
    authListeners.forEach((fn) => fn());
    throw await parseError(res);
  }
  // Gateway errors from the proxy mean the API is unreachable: treat like offline.
  if (res.status === 502 || res.status === 503 || res.status === 504) {
    throw new ApiError(res.status, 'NETWORK_ERROR', 'Servidor indisponível');
  }
  if (!res.ok) throw await parseError(res);
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export const api = {
  get: <T>(path: string, signal?: AbortSignal) => apiRequest<T>(path, { signal }),
  post: <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, { method: 'POST', body: body ?? {} }),
  put: <T>(path: string, body: unknown) => apiRequest<T>(path, { method: 'PUT', body }),
};
