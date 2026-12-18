'use client';

import type { HomeResponse } from '@treino/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useSessionStore } from '@/features/session/store';
import { homeKey, useEnsurePlans } from './queries';

export function useStartWorkout() {
  const router = useRouter();
  const qc = useQueryClient();
  const ensurePlans = useEnsurePlans();
  const start = useSessionStore((s) => s.start);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function startWorkout(templateId: string) {
    setStarting(true);
    setError(null);
    try {
      const home = qc.getQueryData<HomeResponse>(homeKey);
      const auto = home?.auto?.workouts.find((w) => w.id === templateId);
      let s;
      if (auto && home) {
        s = await start({ template: auto, planId: home.activePlan.id });
      } else {
        const { plans } = await ensurePlans();
        const plan = plans.find((p) => p.workouts.some((w) => w.id === templateId));
        const template = plan?.workouts.find((w) => w.id === templateId);
        if (!plan || !template) throw new Error('Treino não encontrado');
        s = await start({ template, planId: plan.id });
      }
      qc.setQueryData<HomeResponse>(homeKey, (h) =>
        h
          ? {
              ...h,
              inProgressSession: {
                id: s.id,
                workoutName: s.workoutName,
                startedAt: s.startedAt,
                doneCount: 0,
                totalCount: s.items.length,
              },
            }
          : h,
      );
      router.push('/treino');
    } catch {
      setError('Não foi possível iniciar o treino. Verifique a conexão e tente de novo.');
    } finally {
      setStarting(false);
    }
  }

  return { startWorkout, starting, error };
}
