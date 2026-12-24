import type { HomeResponse, PlansResponse } from '@treino/contracts';
import { api } from './api';
import { idb, KEYS } from './idb';

/** With a saved copy at hand, a slower answer than this is not worth waiting for. */
const SLOW_MS = 3000;

/**
 * Network-first fetch that falls back to (and refreshes) an IndexedDB copy, for offline use.
 * On a slow connection it returns the copy first and hands the fresh data to `onLate`.
 */
async function cached<T>(
  key: string,
  fetcher: () => Promise<T>,
  onLate?: (data: T) => void | Promise<void>,
): Promise<T> {
  const local = await idb.get<T>(key);
  let returned = false;
  const network = fetcher().then(async (data) => {
    if (returned) await onLate?.(data);
    else void idb.set(key, data);
    return data;
  });
  if (local === undefined) return network;

  let timer: ReturnType<typeof setTimeout> | undefined;
  const slow = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(local), SLOW_MS);
  });
  try {
    return await Promise.race([network.catch(() => local), slow]);
  } finally {
    returned = true;
    clearTimeout(timer);
  }
}

export const fetchPlans = (onLate?: (data: PlansResponse) => void) =>
  cached(
    KEYS.plansCache,
    () => api.get<PlansResponse>('/plans'),
    async (data) => {
      await idb.set(KEYS.plansCache, data);
      onLate?.(data);
    },
  );
export const fetchHome = (onLate?: (data: HomeResponse) => void | Promise<void>) =>
  cached(KEYS.homeCache, () => api.get<HomeResponse>('/home'), onLate);
export const saveHomeCache = (home: HomeResponse) => idb.set(KEYS.homeCache, home);
