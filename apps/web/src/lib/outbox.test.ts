import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from './api';
import { idb, KEYS } from './idb';
import { Outbox, type OutboxEntry } from './outbox';

function resetDb() {
  globalThis.indexedDB = new IDBFactory();
  idb.reset();
}

const entry = (path: string, body: unknown = {}, dedupeKey?: string) => ({
  kind: 'saveLog' as const,
  method: 'PUT' as const,
  path,
  body,
  dedupeKey,
  sessionId: 's1',
});

describe('Outbox', () => {
  beforeEach(() => {
    resetDb();
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => vi.useRealTimers());

  it('sends entries in order and empties the queue', async () => {
    const sent: string[] = [];
    const ob = new Outbox(async (e) => void sent.push(e.path));
    await ob.enqueue(entry('/a'), { flush: false });
    await ob.enqueue(entry('/b'), { flush: false });
    await ob.flush();
    expect(sent).toEqual(['/a', '/b']);
    expect(await ob.entries()).toHaveLength(0);
    expect(ob.getStatus()).toMatchObject({ state: 'idle', pending: 0 });
  });

  it('persists the queue in IndexedDB (survives reload)', async () => {
    const ob = new Outbox(async () => {
      throw new ApiError(0, 'NETWORK_ERROR', 'offline');
    });
    await ob.enqueue(entry('/a'));
    await ob.flush();
    const stored = await idb.get<OutboxEntry[]>(KEYS.outbox);
    expect(stored?.map((e) => e.path)).toEqual(['/a']);

    const sent: string[] = [];
    const reopened = new Outbox(async (e) => void sent.push(e.path));
    await reopened.flush();
    expect(sent).toEqual(['/a']);
  });

  it('keeps entries on network failure, retries with backoff and keeps order', async () => {
    let online = false;
    const sent: string[] = [];
    const send = vi.fn(async (e: OutboxEntry) => {
      if (!online) throw new ApiError(0, 'NETWORK_ERROR', 'offline');
      sent.push(e.path);
    });
    const ob = new Outbox(send);
    await ob.enqueue(entry('/create'), { flush: false });
    await ob.enqueue(entry('/log'), { flush: false });
    await ob.flush();
    expect(ob.getStatus().state).toBe('offline');
    expect(ob.getStatus().pending).toBe(2);
    expect(sent).toEqual([]);

    online = true;
    await vi.advanceTimersByTimeAsync(1100); // first backoff = 1s
    await vi.waitFor(() => expect(sent).toEqual(['/create', '/log']));
    expect(ob.getStatus().pending).toBe(0);
  });

  it('coalesces saves of the same log (latest payload wins, position kept)', async () => {
    const sent: { path: string; body: unknown }[] = [];
    const ob = new Outbox(async (e) => void sent.push({ path: e.path, body: e.body }));
    await ob.enqueue(entry('/create'), { flush: false });
    await ob.enqueue(entry('/log/1', { v: 1 }, 'log:1'), { flush: false });
    await ob.enqueue(entry('/finish'), { flush: false });
    await ob.enqueue(entry('/log/1', { v: 2 }, 'log:1'), { flush: false });
    await ob.flush();
    expect(sent).toEqual([
      { path: '/create', body: {} },
      { path: '/log/1', body: { v: 2 } },
      { path: '/finish', body: {} },
    ]);
  });

  it('re-sends an entry whose payload changed while in flight (idempotent upsert)', async () => {
    const bodies: unknown[] = [];
    let first = true;
    const ob: Outbox = new Outbox(async (e) => {
      bodies.push(e.body);
      if (first) {
        first = false;
        await ob.enqueue(entry('/log/1', { v: 2 }, 'log:1'), { flush: false });
      }
    });
    await ob.enqueue(entry('/log/1', { v: 1 }, 'log:1'), { flush: false });
    await ob.flush();
    expect(bodies).toEqual([{ v: 1 }, { v: 2 }]);
    expect(await ob.entries()).toHaveLength(0);
  });

  it('a repeated send after a lost response is harmless (same ids, idempotent server)', async () => {
    const server = new Map<string, unknown>();
    let dropResponse = true;
    const ob = new Outbox(async (e) => {
      server.set(e.path, e.body); // server applied it…
      if (dropResponse) {
        dropResponse = false;
        throw new ApiError(0, 'NETWORK_ERROR', 'connection lost'); // …but the client never heard back
      }
    });
    await ob.enqueue(entry('/sessions/abc', { id: 'abc' }));
    await ob.flush();
    await vi.advanceTimersByTimeAsync(1100);
    await vi.waitFor(() => expect(ob.getStatus().pending).toBe(0));
    expect(server.size).toBe(1);
  });

  it('drops permanently rejected entries (4xx) and reports them', async () => {
    const dropped: string[] = [];
    const sent: string[] = [];
    const ob = new Outbox(async (e) => {
      if (e.path === '/bad') throw new ApiError(409, 'SESSION_NOT_WRITABLE', 'nope');
      sent.push(e.path);
    });
    ob.onDrop = (e) => dropped.push(e.path);
    await ob.enqueue(entry('/bad'), { flush: false });
    await ob.enqueue(entry('/good'), { flush: false });
    await ob.flush();
    expect(dropped).toEqual(['/bad']);
    expect(sent).toEqual(['/good']);
  });

  it('keeps the whole workout while another one is open on the server, then sends it', async () => {
    let otherOpen = true;
    const sent: string[] = [];
    const ob = new Outbox(async (e) => {
      if (otherOpen) throw new ApiError(409, 'SESSION_ALREADY_IN_PROGRESS', 'busy');
      sent.push(e.path);
    });
    await ob.enqueue(entry('/create'), { flush: false });
    await ob.enqueue(entry('/log'), { flush: false });
    await ob.flush();
    expect(ob.getStatus()).toMatchObject({ state: 'conflict', pending: 2 });

    otherOpen = false;
    await vi.advanceTimersByTimeAsync(1100);
    await vi.waitFor(() => expect(sent).toEqual(['/create', '/log']));
  });

  it('pauses on 401 without losing entries', async () => {
    const ob = new Outbox(async () => {
      throw new ApiError(401, 'UNAUTHENTICATED', 'expired');
    });
    await ob.enqueue(entry('/a'));
    await ob.flush();
    expect(ob.getStatus().state).toBe('auth');
    expect(await ob.entries()).toHaveLength(1);
  });
});
