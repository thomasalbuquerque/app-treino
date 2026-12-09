import { createStore, del, get, set, type UseStore } from 'idb-keyval';

/** Small typed wrapper over IndexedDB (idb-keyval). Safe to call during SSR (no-ops). */

let store: UseStore | null = null;
function db(): UseStore | null {
  if (typeof indexedDB === 'undefined') return null;
  store ??= createStore('treino', 'kv');
  return store;
}

export const idb = {
  async get<T>(key: string): Promise<T | undefined> {
    const s = db();
    return s ? get<T>(key, s) : undefined;
  },
  async set<T>(key: string, value: T): Promise<void> {
    const s = db();
    if (s) await set(key, value, s);
  },
  async del(key: string): Promise<void> {
    const s = db();
    if (s) await del(key, s);
  },
  /** test helper */
  reset() {
    store = null;
  },
};

export const KEYS = {
  outbox: 'outbox:v1',
  activeSession: 'session:active:v1',
  lastFinished: 'session:last-finished:v1',
  homeCache: 'cache:home:v1',
  plansCache: 'cache:plans:v1',
} as const;
