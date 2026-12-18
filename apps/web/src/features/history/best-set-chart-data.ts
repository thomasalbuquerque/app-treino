import type { ExerciseHistoryEntry } from '@treino/contracts';

export type ChartMetric = 'load' | 'reps' | 'time';

export type ChartPoint = { date: string; v: number; entry: ExerciseHistoryEntry };

/** Oldest → newest points of the best set for the chosen metric; entries without a best set are skipped. */
export function chartPoints(entries: ExerciseHistoryEntry[], metric: ChartMetric): ChartPoint[] {
  return [...entries]
    .reverse()
    .filter((e) => e.bestSet)
    .map((e) => {
      const s = e.bestSet!;
      const v = metric === 'time' ? s.durationSeconds : metric === 'reps' ? s.reps : s.loadKg;
      return { date: e.date, v: v ?? 0, entry: e };
    });
}

/**
 * Load is the default view, but when it never changed (same weight every time, or
 * bodyweight with no extra load) the progress is in the reps, so start there.
 */
export function defaultMetric(entries: ExerciseHistoryEntry[], isTime: boolean): ChartMetric {
  if (isTime) return 'time';
  const loads = chartPoints(entries, 'load').map((p) => p.v);
  return loads.length > 0 && loads.every((l) => l === loads[0]) ? 'reps' : 'load';
}

/**
 * Y range with headroom, so the line never sticks to the bottom edge. A flat series
 * sits in the middle of the plot; the range never goes below zero.
 */
export function chartDomain(values: number[]): [number, number] {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const pad = hi === lo ? Math.max(1, Math.abs(hi) * 0.25) : (hi - lo) * 0.2;
  const min = Math.max(0, lo - pad);
  // Keep a flat series centred even when the floor is clamped at zero.
  const max = hi === lo ? hi + (hi - min || pad) : hi + pad;
  return [min, max];
}
