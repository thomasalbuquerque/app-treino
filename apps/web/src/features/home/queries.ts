'use client';

import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { HomeResponse, PlansResponse } from '@treino/contracts';
import { idb, KEYS } from '@/lib/idb';
import { getOutbox } from '@/lib/outbox';
import { fetchHome, fetchPlans, saveHomeCache } from '@/lib/plans-cache';

export const homeKey = ['home'] as const;
export const plansKey = ['plans'] as const;

/**
 * Home data. While a finish/skip is still queued offline, the server would return a stale
 * pointer, so we show the optimistic copy kept in IndexedDB instead.
 */
async function loadHome(client: QueryClient): Promise<HomeResponse> {
  if (await pointerChangePending()) {
    const cached = await idb.get<HomeResponse>(KEYS.homeCache);
    // Don't hold the screen while the queue is sent: once it drains, every query is refreshed.
    void getOutbox().flush();
    if (cached) return cached;
  }
  return fetchHome(async (late) => {
    if (await pointerChangePending()) return; // finished or skipped meanwhile: this is stale
    await saveHomeCache(late);
    client.setQueryData(homeKey, late);
  });
}

async function pointerChangePending() {
  return (await getOutbox().entries()).some(
    (e) => e.kind === 'finish' || e.kind === 'skip' || e.kind === 'discard',
  );
}

const loadPlans = (client: QueryClient) =>
  fetchPlans((late) => void client.setQueryData(plansKey, late));

export function useHome() {
  return useQuery({ queryKey: homeKey, queryFn: ({ client }) => loadHome(client) });
}

export function usePlans() {
  return useQuery({
    queryKey: plansKey,
    queryFn: ({ client }) => loadPlans(client),
    staleTime: 5 * 60_000,
  });
}

export function useEnsurePlans() {
  const qc = useQueryClient();
  return () =>
    qc.ensureQueryData<PlansResponse>({ queryKey: plansKey, queryFn: () => loadPlans(qc) });
}
