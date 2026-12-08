import type { LoadType } from '@treino/contracts';

export interface PerformanceSet {
  setNumber: number;
  loadKg: number | null;
  reps: number | null;
  durationSeconds: number | null;
}

export interface PerformanceCandidate {
  sessionId: string;
  sessionStatus: 'IN_PROGRESS' | 'COMPLETED' | 'DISCARDED';
  exerciseId: string;
  completedAt: Date | null;
  sets: (PerformanceSet & { completed: boolean })[];
}

export interface LastPerformance {
  sessionId: string;
  completedAt: Date;
  /** only completed sets */
  sets: PerformanceSet[];
}

/**
 * Rule 17: the most recent (by completion date) log of the exercise with at least one completed
 * set, from any COMPLETED session (any plan), excluding the current session.
 */
export function selectLastPerformance(
  candidates: PerformanceCandidate[],
  exerciseId: string,
  excludeSessionId: string | null,
): LastPerformance | null {
  const best = candidates
    .filter(
      (c) =>
        c.exerciseId === exerciseId &&
        c.sessionStatus === 'COMPLETED' &&
        c.sessionId !== excludeSessionId &&
        c.completedAt !== null &&
        c.sets.some((s) => s.completed),
    )
    .sort((a, b) => b.completedAt!.getTime() - a.completedAt!.getTime())[0];
  if (!best) return null;
  return {
    sessionId: best.sessionId,
    completedAt: best.completedAt!,
    sets: best.sets
      .filter((s) => s.completed)
      .sort((a, b) => a.setNumber - b.setNumber)
      .map(({ setNumber, loadKg, reps, durationSeconds }) => ({
        setNumber,
        loadKg,
        reps,
        durationSeconds,
      })),
  };
}

/** Best set: longest duration for TIME, otherwise heaviest load (ties broken by reps). */
export function bestSet(sets: PerformanceSet[], loadType: LoadType): PerformanceSet | null {
  if (sets.length === 0) return null;
  const score = (s: PerformanceSet): [number, number] =>
    loadType === 'TIME' ? [s.durationSeconds ?? 0, s.loadKg ?? 0] : [s.loadKg ?? 0, s.reps ?? 0];
  return sets.reduce((best, s) => {
    const [a1, a2] = score(s);
    const [b1, b2] = score(best);
    return a1 > b1 || (a1 === b1 && a2 > b2) ? s : best;
  });
}
