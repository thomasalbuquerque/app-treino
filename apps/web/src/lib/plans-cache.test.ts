import type { HomeResponse } from '@treino/contracts';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError } from './api';
import { idb, KEYS } from './idb';
import { fetchHome } from './plans-cache';

const home = (name: string) => ({ activePlan: { name } }) as HomeResponse;

describe('fetchHome', () => {
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
    idb.reset();
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('returns and saves the fresh data', async () => {
    await idb.set(KEYS.homeCache, home('old'));
    vi.spyOn(api, 'get').mockResolvedValue(home('new'));
    expect(await fetchHome()).toEqual(home('new'));
    await vi.waitFor(async () => expect(await idb.get(KEYS.homeCache)).toEqual(home('new')));
  });

  it('falls back to the saved copy when offline', async () => {
    await idb.set(KEYS.homeCache, home('old'));
    vi.spyOn(api, 'get').mockRejectedValue(new ApiError(0, 'NETWORK_ERROR', 'offline'));
    expect(await fetchHome()).toEqual(home('old'));
  });

  it('on a slow connection shows the saved copy first and hands over the late answer', async () => {
    await idb.set(KEYS.homeCache, home('old'));
    let answer!: (h: HomeResponse) => void;
    vi.spyOn(api, 'get').mockReturnValue(new Promise((r) => (answer = r)));
    const onLate = vi.fn();
    const result = fetchHome(onLate);
    await vi.advanceTimersByTimeAsync(3100);
    expect(await result).toEqual(home('old'));
    expect(onLate).not.toHaveBeenCalled();
    answer(home('new'));
    await vi.waitFor(() => expect(onLate).toHaveBeenCalledWith(home('new')));
  });
});
