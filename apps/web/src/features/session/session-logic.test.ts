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
      mode: 'SEQUENCE',
      activePlan: { id: 'p4', code: 'PLAN_4X', name: '4x' },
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
      auto: null,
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

  it('auto mode: the finished category rests and the oldest one becomes next', () => {
    const workout = (category: 'PUSH' | 'PULL' | 'LEGS', position: number) => ({
      id: `t-${category}`,
      code: `AUTO_${category}`,
      name: `${category} (Auto)`,
      position,
      suggestedWeekday: 0,
      estimatedMinutes: 50,
      items: [],
      category,
    });
    const home = {
      mode: 'AUTO',
      activePlan: { id: 'pa', code: 'PLAN_AUTO', name: 'Auto' },
      nextWorkout: {
        templateId: 't-PULL',
        code: 'AUTO_PULL',
        name: 'PULL (Auto)',
        position: 1,
        exerciseCount: 6,
        estimatedMinutes: 50,
      },
      calendarWorkoutToday: null,
      isCalendarRestDay: false,
      completedToday: null,
      inProgressSession: null,
      lastSession: null,
      sequence: [],
      auto: {
        recommended: 'PULL',
        allResting: false,
        categories: [
          { category: 'PUSH', lastTrainedAt: '2026-12-17T21:00:00Z', daysAgo: 1, resting: true },
          { category: 'PULL', lastTrainedAt: '2026-12-14T21:00:00Z', daysAgo: 4, resting: false },
          { category: 'LEGS', lastTrainedAt: '2026-12-15T21:00:00Z', daysAgo: 3, resting: false },
        ],
        workouts: [workout('PUSH', 0), workout('PULL', 1), workout('LEGS', 2)],
      },
    } satisfies HomeResponse;
    const session = {
      id: 's',
      workoutTemplateId: 't-PULL',
      workoutName: 'PULL (Auto)',
      finishedAt: '2026-12-18T21:00:00Z',
    } as LocalSession;
    const h = optimisticHomeAfterFinish(home, session, undefined);
    expect(h.auto?.recommended).toBe('LEGS');
    expect(h.nextWorkout.code).toBe('AUTO_LEGS');
    expect(h.auto?.categories.find((c) => c.category === 'PULL')?.resting).toBe(true);
    expect(h.completedToday?.workoutName).toBe('PULL (Auto)');
  });
});
