import type { HomeResponse, PlansResponse } from '@treino/contracts';
import { api } from './api';
import { idb, KEYS } from './idb';

/** Network-first fetch that falls back to (and refreshes) an IndexedDB copy, for offline use. */
async function cached<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  try {
    const data = await fetcher();
    void idb.set(key, data);
    return data;
  } catch (e) {
    const local = await idb.get<T>(key);
    if (local !== undefined) return local;
    throw e;
  }
}

export const fetchPlans = () => cached(KEYS.plansCache, () => api.get<PlansResponse>('/plans'));
export const fetchHome = () => cached(KEYS.homeCache, () => api.get<HomeResponse>('/home'));
export const saveHomeCache = (home: HomeResponse) => idb.set(KEYS.homeCache, home);
