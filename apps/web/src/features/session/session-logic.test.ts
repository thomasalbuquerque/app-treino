import type { HomeResponse } from '@treino/contracts';
import { describe, expect, it } from 'vitest';
import { optimisticHomeAfterFinish, suggestedLoad, summarize, visibleSets } from './session-logic';
import type { LocalSession } from './types';

const baseItem = {
  exerciseLogId: 'l1',
  position: 0,
  status: 'PENDING' as const,
  notes: null,
  completedAt: null,
  exercise: {
    id: 'e',
    slug: 's',
    name: 'Supino',
    muscleGroup: '',
    loadType: 'DUMBBELL_PAIR' as const,
    isUnilateral: false,
    imagePath: '',
    cue: '',
  },
  target: { sets: 3, type: 'REPS_RANGE' as const, min: 8, max: 12, restSeconds: 90 },
  sets: [],
  lastPerformance: {
    date: '2026-12-01',
    completedAt: '2026-12-01T20:00:00Z',
    sets: [
      { setNumber: 1, loadKg: 16, reps: 10, durationSeconds: null },
      { setNumber: 2, loadKg: 14, reps: 10, durationSeconds: null },
    ],
  },
  progressionHint: null,
};

describe('session logic', () => {
  it('shows one row per target set plus extras', () => {
    expect(visibleSets(baseItem)).toHaveLength(3);
    expect(
      visibleSets({
        ...baseItem,
        sets: [{ setNumber: 4, loadKg: 1, reps: 1, durationSeconds: null, completed: true }],
      }),
    ).toHaveLength(4);
  });

  it('suggests load from same set last time, then previous set of this session', () => {
    expect(suggestedLoad(baseItem, 2)).toBe(14);
    const item = {
      ...baseItem,
      lastPerformance: null,
      sets: [{ setNumber: 1, loadKg: 20, reps: 8, durationSeconds: null, completed: true }],
    };
    expect(suggestedLoad(item, 2)).toBe(20);
  });

  it('summarizes progression highlights', () => {
    const session: LocalSession = {
      id: 's',
      planId: 'p',
      workoutTemplateId: 't',
      workoutName: 'Superior A',
      status: 'COMPLETED',
      startedAt: '2026-12-08T20:00:00Z',
      finishedAt: '2026-12-08T21:00:00Z',
      updatedAt: 0,
      items: [
        {
          ...baseItem,
          sets: [{ setNumber: 1, loadKg: 18, reps: 8, durationSeconds: null, completed: true }],
        },
      ],
    };
    const s = summarize(session);
    expect(s.durationSeconds).toBe(3600);
    expect(s.totalSets).toBe(1);
    expect(s.highlights[0]?.detail).toBe('carga 16 → 18 kg');
  });

  it('moves the optimistic pointer after finishing', () => {
    const home = {
      activePlan: { code: 'PLAN_4X', name: '4x' },
      nextWorkout: {
        templateId: 't0',
        code: 'A',
        name: 'A',
        position: 0,
        exerciseCount: 7,
        estimatedMinutes: 60,
      },
      calendarWorkoutToday: null,
      isCalendarRestDay: true,
      completedToday: null,
      inProgressSession: null,
      lastSession: null,
      sequence: [
        { templateId: 't0', code: 'A', name: 'A', position: 0, isNext: true },
        { templateId: 't1', code: 'B', name: 'B', position: 1, isNext: false },
      ],
    } satisfies HomeResponse;
    const session = {
      id: 's',
      workoutTemplateId: 't1',
      workoutName: 'B',
      finishedAt: '2026-12-08T21:00:00Z',
    } as LocalSession;
    const h = optimisticHomeAfterFinish(home, session, undefined);
    expect(h.nextWorkout.code).toBe('A');
    expect(h.completedToday?.workoutName).toBe('B');
  });
});
