import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest, onAuthRequired } from './api';

const json = (status: number, body: unknown = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** Answers 401 to everything except the refresh, which is up to the test. */
function stubFetch(refresh: () => Promise<Response>) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      url.endsWith('/auth/refresh') ? refresh() : Promise.resolve(json(401)),
    ),
  );
}

describe('apiRequest when the access token expired', () => {
  const authRequired = vi.fn();
  let off: () => void;
  beforeEach(() => {
    authRequired.mockClear();
    off = onAuthRequired(authRequired);
  });
  afterEach(async () => {
    off();
    vi.unstubAllGlobals();
    await new Promise((r) => setTimeout(r, 1)); // lets the shared refresh attempt reset
  });

  it('asks for login only when the server refuses the refresh', async () => {
    stubFetch(() => Promise.resolve(json(401)));
    await expect(apiRequest('/home')).rejects.toMatchObject({ status: 401 });
    expect(authRequired).toHaveBeenCalledOnce();
  });

  it('is just offline when the refresh cannot reach the server', async () => {
    stubFetch(() => Promise.reject(new TypeError('Failed to fetch')));
    await expect(apiRequest('/home')).rejects.toMatchObject({ isNetwork: true });
    expect(authRequired).not.toHaveBeenCalled();
  });

  it('is just offline when the server fails during the refresh', async () => {
    stubFetch(() => Promise.resolve(json(503)));
    await expect(apiRequest('/home')).rejects.toMatchObject({ isNetwork: true });
    expect(authRequired).not.toHaveBeenCalled();
  });
});

describe('apiRequest timeout', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('gives up on a dead connection and reports it as a network error', async () => {
    const timeout = vi
      .spyOn(AbortSignal, 'timeout')
      .mockImplementation(() => AbortSignal.abort(new DOMException('slow', 'TimeoutError')));
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init: RequestInit) => Promise.reject(init.signal!.reason)),
    );
    await expect(apiRequest('/home')).rejects.toMatchObject({ isNetwork: true });
    timeout.mockRestore();
  });
});
