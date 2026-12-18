'use client';

import type {
  HomeResponse,
  SessionDto,
  SessionItemDto,
  WorkoutPlanDto,
  WorkoutTemplateDto,
} from '@treino/contracts';
import { create } from 'zustand';
import { ApiError, api } from '@/lib/api';
import { idb, KEYS } from '@/lib/idb';
import { getOutbox } from '@/lib/outbox';
import {
  buildLocalSession,
  fromServer,
  hasCompletedSet,
  mergeServerFields,
  optimisticHomeAfterFinish,
  toSavePayload,
} from './session-logic';
import type { LocalSession, LocalSet } from './types';

const SAVE_DEBOUNCE_MS = 1000;
const timers = new Map<string, ReturnType<typeof setTimeout>>();

interface SessionState {
  hydrated: boolean;
  session: LocalSession | null;
  hydrate(): Promise<void>;
  start(input: { template: WorkoutTemplateDto; planId: string }): Promise<LocalSession>;
  adopt(server: SessionDto): Promise<void>;
  mergeServer(server: SessionDto): Promise<void>;
  updateSet(logId: string, setNumber: number, patch: Partial<LocalSet>): void;
  toggleSet(logId: string, setNumber: number, completed: boolean): void;
  addSet(logId: string): void;
  removeLastSet(logId: string): void;
  setStatus(logId: string, status: 'DONE' | 'SKIPPED' | 'PENDING'): void;
  finish(ctx: { home?: HomeResponse; plans?: WorkoutPlanDto[] }): Promise<{ home?: HomeResponse }>;
  discard(): Promise<void>;
  clear(): Promise<void>;
  reconcile(): Promise<void>;
}

const outbox = () => getOutbox();

function persist(session: LocalSession | null) {
  return session ? idb.set(KEYS.activeSession, session) : idb.del(KEYS.activeSession);
}

function enqueueLogSave(session: LocalSession, item: SessionItemDto, flush = true) {
  timers.delete(item.exerciseLogId);
  return outbox().enqueue(
    {
      kind: 'saveLog',
      method: 'PUT',
      path: `/sessions/${session.id}/exercise-logs/${item.exerciseLogId}`,
      body: toSavePayload(item),
      dedupeKey: `log:${item.exerciseLogId}`,
      sessionId: session.id,
    },
    { flush },
  );
}

async function flushDebounced(get: () => SessionState) {
  const s = get().session;
  if (!s) return;
  const ids = [...timers.keys()];
  ids.forEach((id) => clearTimeout(timers.get(id)));
  for (const id of ids) {
    const item = s.items.find((i) => i.exerciseLogId === id);
    if (item) await enqueueLogSave(s, item, false);
  }
}

function enqueueCreate(s: LocalSession) {
  return outbox().enqueue({
    kind: 'createSession',
    method: 'POST',
    path: '/sessions',
    body: {
      id: s.id,
      workoutTemplateId: s.workoutTemplateId,
      startedAt: s.startedAt,
      exerciseLogIds: s.items.map((i) => i.exerciseLogId),
      // Auto workouts have no fixed template items: the server takes them from here.
      items: s.items.map((i) => ({
        exerciseId: i.exercise.id,
        sets: i.target.sets,
        targetType: i.target.type,
        targetMin: i.target.min,
        targetMax: i.target.max,
        restSeconds: i.target.restSeconds,
      })),
    },
    dedupeKey: `create:${s.id}`,
    sessionId: s.id,
  });
}

export const useSessionStore = create<SessionState>((set, get) => {
  /** Applies a change to one exercise log, persists locally right away. */
  const mutateItem = (logId: string, fn: (item: SessionItemDto) => SessionItemDto) => {
    const s = get().session;
    if (!s) return null;
    const items = s.items.map((i) => (i.exerciseLogId === logId ? fn(i) : i));
    const next = { ...s, items, updatedAt: Date.now() };
    set({ session: next });
    void persist(next);
    return next;
  };

  const scheduleSave = (logId: string) => {
    clearTimeout(timers.get(logId));
    timers.set(
      logId,
      setTimeout(() => {
        const s = get().session;
        const item = s?.items.find((i) => i.exerciseLogId === logId);
        if (s && item) void enqueueLogSave(s, item);
      }, SAVE_DEBOUNCE_MS),
    );
  };

  const upsertSet = (sets: LocalSet[], setNumber: number, patch: Partial<LocalSet>) => {
    const existing = sets.find((x) => x.setNumber === setNumber);
    const base: LocalSet = existing ?? {
      setNumber,
      loadKg: null,
      reps: null,
      durationSeconds: null,
      completed: false,
    };
    const merged = { ...base, ...patch, setNumber };
    return existing
      ? sets.map((x) => (x.setNumber === setNumber ? merged : x))
      : [...sets, merged].sort((a, b) => a.setNumber - b.setNumber);
  };

  return {
    hydrated: false,
    session: null,

    async hydrate() {
      if (get().hydrated) return;
      const local = (await idb.get<LocalSession>(KEYS.activeSession)) ?? null;
      set({ session: local, hydrated: true });
    },

    async start({ template, planId }) {
      const s = buildLocalSession(template, planId);
      set({ session: s });
      await persist(s);
      await enqueueCreate(s);
      return s;
    },

    async adopt(server) {
      const s = fromServer(server);
      set({ session: s });
      await persist(s);
    },

    async mergeServer(server) {
      const s = get().session;
      if (!s || s.id !== server.id) return;
      const next = mergeServerFields(s, server);
      set({ session: next });
      await persist(next);
    },

    updateSet(logId, setNumber, patch) {
      mutateItem(logId, (i) => ({ ...i, sets: upsertSet(i.sets, setNumber, patch) }));
      scheduleSave(logId);
    },

    toggleSet(logId, setNumber, completed) {
      mutateItem(logId, (i) => ({ ...i, sets: upsertSet(i.sets, setNumber, { completed }) }));
      scheduleSave(logId);
    },

    addSet(logId) {
      mutateItem(logId, (i) => {
        const n = Math.max(i.target.sets, ...i.sets.map((s) => s.setNumber)) + 1;
        return { ...i, sets: upsertSet(i.sets, n, {}) };
      });
    },

    removeLastSet(logId) {
      mutateItem(logId, (i) => {
        const max = Math.max(0, ...i.sets.map((s) => s.setNumber));
        if (max <= i.target.sets) return i;
        return { ...i, sets: i.sets.filter((s) => s.setNumber !== max) };
      });
      scheduleSave(logId);
    },

    setStatus(logId, status) {
      const s = mutateItem(logId, (i) => ({
        ...i,
        status,
        completedAt: status === 'DONE' ? (i.completedAt ?? new Date().toISOString()) : null,
      }));
      const item = s?.items.find((i) => i.exerciseLogId === logId);
      if (s && item) {
        clearTimeout(timers.get(logId));
        void enqueueLogSave(s, item);
      }
    },

    async finish({ home, plans }) {
      const s = get().session;
      if (!s) throw new Error('Nenhum treino em andamento');
      if (!s.items.some(hasCompletedSet)) {
        throw new ApiError(
          422,
          'CANNOT_FINISH_EMPTY_SESSION',
          'Conclua pelo menos uma série antes de finalizar',
        );
      }
      await flushDebounced(get);
      const finishedAt = new Date().toISOString();
      const finished: LocalSession = {
        ...s,
        status: 'COMPLETED',
        finishedAt,
        items: s.items.map((i) =>
          hasCompletedSet(i)
            ? { ...i, status: 'DONE', completedAt: i.completedAt ?? finishedAt }
            : { ...i, status: 'SKIPPED', completedAt: null },
        ),
      };
      await idb.set(KEYS.lastFinished, finished);
      await outbox().enqueue({
        kind: 'finish',
        method: 'POST',
        path: `/sessions/${s.id}/finish`,
        body: { finishedAt },
        dedupeKey: `finish:${s.id}`,
        sessionId: s.id,
      });
      set({ session: null });
      await persist(null);
      if (!home) return {};
      const optimistic = optimisticHomeAfterFinish(home, finished, plans);
      await idb.set(KEYS.homeCache, optimistic);
      return { home: optimistic };
    },

    async discard() {
      const s = get().session;
      if (!s) return;
      [...timers.values()].forEach(clearTimeout);
      timers.clear();
      await outbox().enqueue({
        kind: 'discard',
        method: 'POST',
        path: `/sessions/${s.id}/discard`,
        body: {},
        dedupeKey: `discard:${s.id}`,
        sessionId: s.id,
      });
      set({ session: null });
      await persist(null);
      const home = await idb.get<HomeResponse>(KEYS.homeCache);
      if (home) await idb.set(KEYS.homeCache, { ...home, inProgressSession: null });
    },

    async clear() {
      set({ session: null });
      await persist(null);
    },

    /** Section 9.3.1: restore local session and reconcile with GET /sessions/current. */
    async reconcile() {
      await get().hydrate();
      const local = get().session;
      let server: SessionDto | null = null;
      try {
        server = await api.get<SessionDto>('/sessions/current');
      } catch (e) {
        if (!(e instanceof ApiError) || e.status !== 404) return; // offline etc.: keep local
      }

      if (server) {
        const closing = (await outbox().entries()).some(
          (e) => (e.kind === 'finish' || e.kind === 'discard') && e.sessionId === server!.id,
        );
        if (closing) return; // finished/discarded locally, not yet synced
        if (!local) return get().adopt(server);
        if (local.id === server.id) return get().mergeServer(server);
        // A different session is in progress on the server.
        if (await outbox().hasPendingFor(local.id)) return;
        return get().adopt(server);
      }

      if (!local || local.status !== 'IN_PROGRESS') return;
      if (await outbox().hasPendingFor(local.id)) return;
      try {
        const remote = await api.get<SessionDto>(`/sessions/${local.id}`);
        if (remote.status !== 'IN_PROGRESS') await get().clear();
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) {
          // Server never got it (queue lost?): replay creation and every log.
          await enqueueCreate(local);
          for (const item of local.items) {
            if (item.sets.length > 0 || item.status !== 'PENDING')
              await enqueueLogSave(local, item);
          }
        }
      }
    },
  };
});

/** When the server confirms creation, pull "last time" data and hints into the local copy. */
export function wireOutboxToSessionStore() {
  const ob = getOutbox();
  ob.onSent = (entry, response) => {
    if (entry.kind === 'createSession' && response && typeof response === 'object') {
      void useSessionStore.getState().mergeServer(response as SessionDto);
    }
  };
}
