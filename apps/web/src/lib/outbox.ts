import { ApiError, apiRequest } from './api';
import { idb, KEYS } from './idb';
import { uuid } from './uuid';

/**
 * Persistent write queue (IndexedDB). Every write becomes an entry, sent strictly in order.
 * IDs are client-generated and every endpoint is idempotent, so re-sending is always safe.
 */

export type OutboxKind = 'createSession' | 'saveLog' | 'finish' | 'discard' | 'skip';

export interface OutboxEntry {
  id: string;
  kind: OutboxKind;
  method: 'POST' | 'PUT';
  path: string;
  body: unknown;
  /** entries with the same key are coalesced (latest payload wins, original position kept) */
  dedupeKey?: string;
  sessionId?: string;
  createdAt: number;
  attempts: number;
}

export type SyncState = 'idle' | 'syncing' | 'offline' | 'auth' | 'error' | 'conflict';

export interface OutboxStatus {
  state: SyncState;
  pending: number;
  lastError?: string;
}

type Listener = (s: OutboxStatus) => void;
export type DropHandler = (entry: OutboxEntry, error: ApiError) => void;

const MAX_BACKOFF_MS = 60_000;

export class Outbox {
  private queue: OutboxEntry[] | null = null;
  private running: Promise<void> | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private backoff = 1000;
  private status: OutboxStatus = { state: 'idle', pending: 0 };
  private listeners = new Set<Listener>();
  private lock: Promise<unknown> = Promise.resolve();
  onDrop: DropHandler | null = null;
  onSent: ((entry: OutboxEntry, response: unknown) => void) | null = null;

  constructor(private readonly send = defaultSend) {}

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    fn(this.status);
    return () => this.listeners.delete(fn);
  }

  getStatus() {
    return this.status;
  }

  private setStatus(patch: Partial<OutboxStatus>) {
    this.status = { ...this.status, ...patch, pending: this.queue?.length ?? this.status.pending };
    this.listeners.forEach((l) => l(this.status));
  }

  /** Serializes read-modify-write of the persisted queue. */
  private withLock<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.lock.then(fn, fn);
    this.lock = next.catch(() => undefined);
    return next;
  }

  private async load(): Promise<OutboxEntry[]> {
    this.queue ??= (await idb.get<OutboxEntry[]>(KEYS.outbox)) ?? [];
    return this.queue;
  }

  private async persist() {
    await idb.set(KEYS.outbox, this.queue ?? []);
    this.setStatus({});
  }

  async entries(): Promise<OutboxEntry[]> {
    return [...(await this.load())];
  }

  async hasPendingFor(sessionId: string): Promise<boolean> {
    return (await this.load()).some((e) => e.sessionId === sessionId);
  }

  async enqueue(
    e: Omit<OutboxEntry, 'id' | 'createdAt' | 'attempts'>,
    opts: { flush?: boolean } = {},
  ): Promise<void> {
    await this.withLock(async () => {
      const q = await this.load();
      const existing = e.dedupeKey ? q.find((x) => x.dedupeKey === e.dedupeKey) : undefined;
      if (existing) {
        existing.body = e.body;
        existing.path = e.path;
      } else {
        q.push({ ...e, id: uuid(), createdAt: Date.now(), attempts: 0 });
      }
      await this.persist();
    });
    if (opts.flush !== false) void this.flush();
  }

  /** Sends queued entries in order. Safe to call any time (online, visibilitychange, timer). */
  flush(): Promise<void> {
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    this.running ??= this.drain().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async drain() {
    await this.load();
    while (true) {
      const head = this.queue![0];
      if (!head) {
        this.backoff = 1000;
        this.setStatus({ state: 'idle', lastError: undefined });
        return;
      }
      this.setStatus({ state: 'syncing' });
      const sentBody = head.body;
      try {
        const response = await this.send({ ...head });
        await this.withLock(async () => {
          // The entry may have been coalesced with a newer payload while in flight.
          const current = this.queue!.find((x) => x.id === head.id);
          if (current && current.body === sentBody) {
            this.queue = this.queue!.filter((x) => x.id !== head.id);
            await this.persist();
          }
        });
        this.onSent?.(head, response);
      } catch (err) {
        const e = err instanceof ApiError ? err : new ApiError(0, 'NETWORK_ERROR', String(err));
        if (e.isNetwork || e.status === 408 || e.status === 429 || e.status >= 500) {
          head.attempts += 1;
          await this.withLock(() => this.persist());
          this.scheduleRetry();
          this.setStatus({ state: e.isNetwork ? 'offline' : 'error', lastError: e.message });
          return;
        }
        if (e.status === 401) {
          // Keep everything; resume after the user logs in again.
          this.setStatus({ state: 'auth', lastError: e.message });
          return;
        }
        if (e.code === 'SESSION_ALREADY_IN_PROGRESS') {
          // Another workout is open on the server (other device). Dropping this entry would lose
          // the whole workout, so wait until that one is finished or discarded.
          this.scheduleRetry();
          this.setStatus({ state: 'conflict', lastError: e.message });
          return;
        }
        // Permanent rejection (4xx): drop it so the queue doesn't get stuck.
        await this.withLock(async () => {
          this.queue = this.queue!.filter((x) => x.id !== head.id);
          await this.persist();
        });
        this.onDrop?.(head, e);
      }
    }
  }

  private scheduleRetry() {
    const delay = this.backoff;
    this.backoff = Math.min(this.backoff * 2, MAX_BACKOFF_MS);
    this.retryTimer = setTimeout(() => void this.flush(), delay);
  }

  /** test helper */
  async clear() {
    this.queue = [];
    await this.persist();
  }
}

async function defaultSend(e: OutboxEntry): Promise<unknown> {
  return apiRequest(e.path, { method: e.method, body: e.body });
}

let singleton: Outbox | null = null;
export function getOutbox(): Outbox {
  singleton ??= new Outbox();
  return singleton;
}
