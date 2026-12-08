import { describe, expect, it } from 'vitest';
import { isSameLocalDay, localDate } from '../../../../shared/domain/index.js';
import { calendarWorkoutFor } from '../services/calendar.js';
import {
  bestSet,
  selectLastPerformance,
  type PerformanceCandidate,
} from '../services/performance.js';
import { adviseProgression } from '../services/progression-advisor.js';
import { Weight } from '../value-objects/weight.js';
import { PLAN_4X } from './fixtures.js';

const TZ = 'America/Sao_Paulo';

describe('calendar (rule 8)', () => {
  it('uses the weekday in the user timezone, not UTC', () => {
    // Tuesday 2026-12-08 01:30 UTC == Monday 2026-12-07 22:30 in São Paulo
    const lateMonday = new Date('2026-12-08T01:30:00Z');
    expect(calendarWorkoutFor(PLAN_4X, lateMonday, TZ)?.code).toBe('UPPER_A');
    expect(calendarWorkoutFor(PLAN_4X, lateMonday, 'UTC')?.code).toBe('LOWER_A');
  });

  it('turns the day at local midnight', () => {
    expect(calendarWorkoutFor(PLAN_4X, new Date('2026-12-08T02:59:59Z'), TZ)?.code).toBe('UPPER_A');
    expect(calendarWorkoutFor(PLAN_4X, new Date('2026-12-08T03:00:00Z'), TZ)?.code).toBe('LOWER_A');
  });

  it('returns null on a calendar rest day', () => {
    // Wednesday 2026-12-09 noon in São Paulo
    expect(calendarWorkoutFor(PLAN_4X, new Date('2026-12-09T15:00:00Z'), TZ)).toBeNull();
    // Sunday
    expect(calendarWorkoutFor(PLAN_4X, new Date('2026-12-13T15:00:00Z'), TZ)).toBeNull();
  });

  it('computes local dates and same-day checks (rule 10)', () => {
    expect(localDate(new Date('2026-12-08T02:00:00Z'), TZ)).toBe('2026-12-07');
    expect(
      isSameLocalDay(new Date('2026-12-07T12:00:00Z'), new Date('2026-12-08T02:59:00Z'), TZ),
    ).toBe(true);
    expect(
      isSameLocalDay(new Date('2026-12-07T12:00:00Z'), new Date('2026-12-08T03:00:00Z'), TZ),
    ).toBe(false);
  });
});

const set = (
  setNumber: number,
  loadKg: number | null,
  reps: number | null,
  completed = true,
  durationSeconds: number | null = null,
) => ({
  setNumber,
  loadKg,
  reps,
  durationSeconds,
  completed,
});

describe('selectLastPerformance (rule 17)', () => {
  const base: PerformanceCandidate[] = [
    {
      sessionId: 's1',
      sessionStatus: 'COMPLETED',
      exerciseId: 'e1',
      completedAt: new Date('2026-12-01T20:00:00Z'),
      sets: [set(1, 16, 10)],
    },
    {
      sessionId: 's2',
      sessionStatus: 'COMPLETED',
      exerciseId: 'e1',
      completedAt: new Date('2026-12-03T20:00:00Z'),
      sets: [set(1, 18, 8), set(2, 18, 7, false)],
    },
    {
      sessionId: 's3',
      sessionStatus: 'DISCARDED',
      exerciseId: 'e1',
      completedAt: new Date('2026-12-04T20:00:00Z'),
      sets: [set(1, 20, 8)],
    },
    {
      sessionId: 's4',
      sessionStatus: 'COMPLETED',
      exerciseId: 'e1',
      completedAt: new Date('2026-12-05T20:00:00Z'),
      sets: [set(1, 20, 8, false)],
    },
    {
      sessionId: 's5',
      sessionStatus: 'COMPLETED',
      exerciseId: 'e2',
      completedAt: new Date('2026-12-06T20:00:00Z'),
      sets: [set(1, 30, 8)],
    },
    {
      sessionId: 'current',
      sessionStatus: 'COMPLETED',
      exerciseId: 'e1',
      completedAt: new Date('2026-12-07T20:00:00Z'),
      sets: [set(1, 22, 8)],
    },
  ];

  it('picks the most recent completed log with a completed set, excluding current/discarded', () => {
    const r = selectLastPerformance(base, 'e1', 'current');
    expect(r?.sessionId).toBe('s2');
    expect(r?.sets).toEqual([{ setNumber: 1, loadKg: 18, reps: 8, durationSeconds: null }]);
  });

  it('returns null when there is no history', () => {
    expect(selectLastPerformance(base, 'e3', null)).toBeNull();
  });
});

describe('adviseProgression (rule 18)', () => {
  const reps = { sets: 3, type: 'REPS_RANGE' as const, max: 12 };

  it('REPS_RANGE: all target sets at max → INCREASE_LOAD', () => {
    expect(adviseProgression(reps, [set(1, 10, 12), set(2, 10, 12), set(3, 10, 13)])).toBe(
      'INCREASE_LOAD',
    );
  });
  it('REPS_RANGE: one set below max → no hint', () => {
    expect(adviseProgression(reps, [set(1, 10, 12), set(2, 10, 11), set(3, 10, 12)])).toBeNull();
  });
  it('REPS_RANGE: fewer sets than target → no hint', () => {
    expect(adviseProgression(reps, [set(1, 10, 12), set(2, 10, 12)])).toBeNull();
  });
  it('TIME_RANGE: all durations at max → INCREASE_TIME_OR_LOAD', () => {
    const t = { sets: 2, type: 'TIME_RANGE' as const, max: 60 };
    expect(adviseProgression(t, [set(1, null, null, true, 60), set(2, null, null, true, 65)])).toBe(
      'INCREASE_TIME_OR_LOAD',
    );
    expect(
      adviseProgression(t, [set(1, null, null, true, 60), set(2, null, null, true, 45)]),
    ).toBeNull();
  });
  it('NEAR_FAILURE: never suggests', () => {
    expect(
      adviseProgression({ sets: 1, type: 'NEAR_FAILURE', max: null }, [set(1, 0, 50)]),
    ).toBeNull();
  });
  it('no previous performance → no hint', () => {
    expect(adviseProgression(reps, null)).toBeNull();
  });
});

describe('bestSet', () => {
  it('heaviest load, ties by reps; longest duration for TIME', () => {
    expect(
      bestSet([set(1, 16, 10), set(2, 18, 6), set(3, 18, 8)], 'DUMBBELL_PAIR')?.setNumber,
    ).toBe(3);
    expect(
      bestSet([set(1, null, null, true, 40), set(2, null, null, true, 55)], 'TIME')?.setNumber,
    ).toBe(2);
  });
});

describe('Weight', () => {
  it('accepts up to 2 decimals and rejects negatives', () => {
    expect(Weight.create(2.5).kg).toBe(2.5);
    expect(Weight.create(0.1 + 0.2).kg).toBe(0.3);
    expect(() => Weight.create(-1)).toThrow();
    expect(() => Weight.create(1.234)).toThrow();
  });
});
