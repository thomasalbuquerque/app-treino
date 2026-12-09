'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { HomeResponse, PlansResponse } from '@treino/contracts';
import { idb, KEYS } from '@/lib/idb';
import { getOutbox } from '@/lib/outbox';
import { fetchHome, fetchPlans } from '@/lib/plans-cache';

export const homeKey = ['home'] as const;
export const plansKey = ['plans'] as const;

/**
 * Home data. While a finish/skip is still queued offline, the server would return a stale
 * pointer, so we show the optimistic copy kept in IndexedDB instead.
 */
async function loadHome(): Promise<HomeResponse> {
  const outbox = getOutbox();
  const pending = (await outbox.entries()).some(
    (e) => e.kind === 'finish' || e.kind === 'skip' || e.kind === 'discard',
  );
  if (pending) {
    await outbox.flush();
    const stillPending = (await outbox.entries()).some(
      (e) => e.kind === 'finish' || e.kind === 'skip' || e.kind === 'discard',
    );
    const cached = await idb.get<HomeResponse>(KEYS.homeCache);
    if (stillPending && cached) return cached;
  }
  return fetchHome();
}

export function useHome() {
  return useQuery({ queryKey: homeKey, queryFn: loadHome });
}

export function usePlans() {
  return useQuery({ queryKey: plansKey, queryFn: fetchPlans, staleTime: 5 * 60_000 });
}

export function useEnsurePlans() {
  const qc = useQueryClient();
  return () => qc.ensureQueryData<PlansResponse>({ queryKey: plansKey, queryFn: fetchPlans });
}
