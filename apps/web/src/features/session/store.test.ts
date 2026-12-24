import type { WorkoutTemplateDto } from '@treino/contracts';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { idb, KEYS } from '@/lib/idb';
import { getOutbox, type OutboxEntry } from '@/lib/outbox';
import { useSessionStore } from './store';

const template = {
  id: 't1',
  name: 'Pull A',
  items: [
    {
      id: 'i1',
      position: 0,
      exercise: { id: 'e1', slug: 'face-pull', name: 'Face pull', loadType: 'CABLE' },
      target: { sets: 3, type: 'REPS_RANGE', min: 8, max: 12, restSeconds: 50 },
    },
  ],
} as unknown as WorkoutTemplateDto;

describe('session store', () => {
  beforeEach(async () => {
    globalThis.indexedDB = new IDBFactory();
    idb.reset();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await getOutbox().clear();
  });

  it('queues a ticked set immediately, so killing the app right after loses nothing', async () => {
    const { start, updateSet, toggleSet } = useSessionStore.getState();
    const s = await start({ template, planId: 'p1' });
    const logId = s.items[0]!.exerciseLogId;
    updateSet(logId, 1, { loadKg: 22.5, reps: 10 });
    toggleSet(logId, 1, true);

    // Well before the 1 s send debounce, what a reopened app would read from the device:
    await vi.waitFor(
      async () => {
        const stored = (await idb.get<OutboxEntry[]>(KEYS.outbox)) ?? [];
        expect(stored.map((e) => e.kind)).toEqual(['createSession', 'saveLog']);
        expect(stored[1]!.body).toMatchObject({
          sets: [{ setNumber: 1, loadKg: 22.5, reps: 10, completed: true }],
        });
      },
      { timeout: 500 },
    );
  });
});
