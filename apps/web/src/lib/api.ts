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

/**
 * With a weak signal a request can hang for minutes without failing. Giving up lets the caller
 * retry (writes are idempotent). Long enough for the API and the database to wake up.
 */
const REQUEST_TIMEOUT_MS = 30_000;
/** Longer: if we give up on a refresh the server already applied, the new token is lost. */
const REFRESH_TIMEOUT_MS = 60_000;

type RefreshResult = 'ok' | 'denied' | 'unreachable';
let refreshing: Promise<RefreshResult> | null = null;

/** Rotates the tokens once; concurrent callers share the same attempt. */
export function refreshSession(): Promise<RefreshResult> {
  refreshing ??= fetch('/api/auth/refresh', {
    method: 'POST',
    credentials: 'same-origin',
    signal: AbortSignal.timeout(REFRESH_TIMEOUT_MS),
  })
    .then((r): RefreshResult => {
      if (r.ok) return 'ok';
      // Only a real refusal ends the session; a server hiccup must not log the user out.
      return r.status === 401 || r.status === 403 ? 'denied' : 'unreachable';
    })
    .catch((): RefreshResult => 'unreachable')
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
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      cache: 'no-store',
    });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new ApiError(0, 'NETWORK_ERROR', 'Sem conexão');
  }

  if (res.status === 401 && retryAuth && !path.startsWith('/auth/')) {
    const refreshed = await refreshSession();
    if (refreshed === 'ok') return apiRequest<T>(path, { ...opts, retryAuth: false });
    if (refreshed === 'unreachable') throw new ApiError(0, 'NETWORK_ERROR', 'Sem conexão');
    authListeners.forEach((fn) => fn());
    throw await parseError(res);
  }
  // Gateway errors from the proxy mean the API is unreachable: treat like offline.
  if (res.status === 502 || res.status === 503 || res.status === 504) {
    throw new ApiError(res.status, 'NETWORK_ERROR', 'Servidor indisponível');
  }
  if (!res.ok) throw await parseError(res);
  if (res.status === 204) return undefined as T;
  let text: string;
  try {
    text = await res.text();
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new ApiError(0, 'NETWORK_ERROR', 'Sem conexão'); // dropped halfway through the answer
  }
  return (text ? JSON.parse(text) : undefined) as T;
}

export const api = {
  get: <T>(path: string, signal?: AbortSignal) => apiRequest<T>(path, { signal }),
  post: <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, { method: 'POST', body: body ?? {} }),
  put: <T>(path: string, body: unknown) => apiRequest<T>(path, { method: 'PUT', body }),
};
