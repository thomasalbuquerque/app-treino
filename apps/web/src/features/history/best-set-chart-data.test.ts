import type { ExerciseHistoryEntry } from '@treino/contracts';
import { describe, expect, it } from 'vitest';
import { chartDomain, chartPoints, defaultMetric } from './best-set-chart-data';

const entry = (
  date: string,
  best: { loadKg: number | null; reps: number | null; durationSeconds?: number | null } | null,
): ExerciseHistoryEntry =>
  ({
    sessionId: date,
    exerciseLogId: date,
    date,
    completedAt: `${date}T10:00:00Z`,
    workoutName: 'A',
    sets: [],
    bestSet: best ? { setNumber: 1, completed: true, durationSeconds: null, ...best } : null,
  }) as unknown as ExerciseHistoryEntry;

// API order: newest first
const sameLoad = [
  entry('2026-12-17', { loadKg: 4, reps: 20 }),
  entry('2026-12-07', { loadKg: 4, reps: 19 }),
  entry('2026-11-28', { loadKg: 4, reps: 18 }),
];

describe('chartDomain', () => {
  it('centres a flat series instead of pinning it to the bottom', () => {
    const [min, max] = chartDomain([4, 4, 4]);
    expect((4 - min) / (max - min)).toBeCloseTo(0.5);
  });

  it('keeps headroom above and below a changing series', () => {
    const [min, max] = chartDomain([18, 19, 20]);
    expect(min).toBeLessThan(18);
    expect(max).toBeGreaterThan(20);
  });

  it('never goes below zero', () => {
    expect(chartDomain([0, 1])[0]).toBe(0);
    const [min, max] = chartDomain([0.5, 0.5]);
    expect(min).toBe(0);
    expect((0.5 - min) / (max - min)).toBeCloseTo(0.5);
  });
});

describe('chartPoints', () => {
  it('orders oldest to newest and skips entries without a best set', () => {
    const pts = chartPoints([...sameLoad, entry('2026-11-01', null)], 'reps');
    expect(pts.map((p) => p.v)).toEqual([18, 19, 20]);
  });
});

describe('defaultMetric', () => {
  it('shows reps when the load never changed', () => {
    expect(defaultMetric(sameLoad, false)).toBe('reps');
  });

  it('shows load when it changed', () => {
    const changed = [entry('2026-12-17', { loadKg: 6, reps: 12 }), ...sameLoad];
    expect(defaultMetric(changed, false)).toBe('load');
  });

  it('shows time for timed exercises', () => {
    expect(defaultMetric(sameLoad, true)).toBe('time');
  });
});
