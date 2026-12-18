import { randomUUID } from 'node:crypto';
import type { HomeResponse, StartSessionRequest } from '@treino/contracts';
import { beforeEach, describe, expect, it } from 'vitest';
import { ImmediateTransactionRunner } from '../../../../shared/application/index.js';
import { ValidationError } from '../../../../shared/domain/index.js';
import {
  CannotSwitchPlanWithSessionInProgressError,
  SessionAlreadyInProgressError,
  type PlanSequence,
  type TemplateSnapshot,
} from '../../domain/index.js';
import { ProgramProvisioner } from '../program-provisioner.js';
import { SessionViewBuilder } from '../session-view.builder.js';
import type { AutoExerciseInfo, ExerciseInfo } from '../ports.js';
import {
  FakeClock,
  FixedTimezoneProvider,
  InMemoryPlanCatalog,
  InMemoryTrainingQueries,
  InMemoryUserProgramRepository,
  InMemoryWorkoutSessionRepository,
  InMemoryWorkoutSkipRepository,
} from '../testing/in-memory.js';
import {
  DiscardSession,
  FinishSession,
  GetCurrentSession,
  GetExerciseHistory,
  GetHomeOverview,
  ListSessionHistory,
  SaveExerciseLog,
  SkipNextWorkout,
  StartSession,
  SwitchPlan,
} from './index.js';

const ex = (id: string, slug: string): ExerciseInfo => ({
  id,
  slug,
  name: slug,
  muscleGroup: 'X',
  loadType: 'DUMBBELL_PAIR',
  isUnilateral: false,
  imagePath: `/exercises/${slug}.webp`,
  cue: '',
});
const auto = (e: ExerciseInfo, pattern: AutoExerciseInfo['pattern']): AutoExerciseInfo => ({
  ...e,
  defaultRestSeconds: 90,
  pattern,
  sets: 3,
  targetType: 'REPS_RANGE',
  targetMin: 8,
  targetMax: 12,
});
const AUTO_EXERCISES = [
  auto(ex(randomUUID(), 'auto-supino'), 'HORIZONTAL_PRESS'),
  auto(ex(randomUUID(), 'auto-triceps'), 'TRICEPS'),
  auto(ex(randomUUID(), 'auto-puxada'), 'VERTICAL_PULL'),
  auto(ex(randomUUID(), 'auto-rosca'), 'BICEPS'),
  auto(ex(randomUUID(), 'auto-agachamento'), 'SQUAT'),
  auto(ex(randomUUID(), 'auto-prancha'), 'CORE'),
];
const EXERCISES = [
  ex('e1', 'supino'),
  ex('e2', 'remada'),
  ex('e3', 'agachamento'),
  ...AUTO_EXERCISES.map(
    ({
      defaultRestSeconds: _r,
      pattern: _p,
      sets: _s,
      targetType: _t,
      targetMin: _a,
      targetMax: _b,
      ...e
    }) => e,
  ),
];

function tpl(
  id: string,
  planId: string,
  name: string,
  position: number,
  exerciseIds: string[],
): TemplateSnapshot {
  return {
    id,
    planId,
    name,
    position,
    items: exerciseIds.map((exerciseId, i) => ({
      exerciseId,
      position: i,
      sets: 2,
      targetType: 'REPS_RANGE' as const,
      targetMin: 8,
      targetMax: 12,
      restSeconds: 75,
    })),
  };
}

const P4 = randomUUID();
const P5 = randomUUID();
const PA = randomUUID();
const T = Array.from({ length: 9 }, () => randomUUID());
const TA = ['AUTO_PUSH', 'AUTO_PULL', 'AUTO_LEGS'].map((code, i) => ({
  ...tpl(randomUUID(), PA, code.replace('AUTO_', '') + ' (Auto)', i, []),
  code,
}));
const templates = [
  tpl(T[0]!, P4, 'Superior A', 0, ['e1', 'e2']),
  tpl(T[1]!, P4, 'Inferior A', 1, ['e3']),
  tpl(T[2]!, P4, 'Superior B', 2, ['e2']),
  tpl(T[3]!, P4, 'Inferior B', 3, ['e3']),
  ...[0, 1, 2, 3, 4].map((i) => tpl(T[4 + i]!, P5, `5x-${i}`, i, ['e1'])),
];
const weekdays4 = [1, 2, 4, 5];
const plans: PlanSequence[] = [
  {
    id: P4,
    code: 'PLAN_4X',
    name: '4x',
    workouts: templates.slice(0, 4).map((t, i) => ({
      templateId: t.id,
      code: `C4${i}`,
      name: t.name,
      position: i,
      suggestedWeekday: weekdays4[i]!,
    })),
  },
  {
    id: P5,
    code: 'PLAN_5X',
    name: '5x',
    workouts: templates.slice(4).map((t, i) => ({
      templateId: t.id,
      code: `C5${i}`,
      name: t.name,
      position: i,
      suggestedWeekday: i + 1,
    })),
  },
  {
    id: PA,
    code: 'PLAN_AUTO',
    name: 'Auto',
    workouts: TA.map((t) => ({
      templateId: t.id,
      code: t.code,
      name: t.name,
      position: t.position,
      suggestedWeekday: 0,
    })),
  },
];

function setup() {
  // Monday 2026-12-07 18:00 São Paulo
  const clock = new FakeClock(new Date('2026-12-07T21:00:00Z'));
  const programs = new InMemoryUserProgramRepository();
  const sessions = new InMemoryWorkoutSessionRepository();
  const skips = new InMemoryWorkoutSkipRepository();
  const catalog = new InMemoryPlanCatalog(plans, [...templates, ...TA], EXERCISES, AUTO_EXERCISES);
  const queries = new InMemoryTrainingQueries(sessions, skips, catalog);
  const tz = new FixedTimezoneProvider();
  const tx = new ImmediateTransactionRunner();
  const provisioner = new ProgramProvisioner(programs, catalog, clock);
  const views = new SessionViewBuilder(catalog, queries, tz);
  return {
    clock,
    sessions,
    home: new GetHomeOverview(provisioner, catalog, sessions, queries, tz, clock),
    switchPlan: new SwitchPlan(provisioner, catalog, programs, sessions, tx, clock),
    skip: new SkipNextWorkout(provisioner, catalog, programs, skips, tx, clock),
    start: new StartSession(catalog, sessions, tx, views),
    current: new GetCurrentSession(sessions, views),
    save: new SaveExerciseLog(sessions, tx, clock),
    finish: new FinishSession(provisioner, catalog, sessions, programs, tx, views),
    discard: new DiscardSession(sessions, tx),
    history: new ListSessionHistory(queries, tz),
    exerciseHistory: new GetExerciseHistory(catalog, queries, tz),
  };
}

type Ctx = ReturnType<typeof setup>;
const U = 'user-1';

async function doWorkout(
  ctx: Ctx,
  templateId: string,
  reps = 10,
  load = 16,
  items?: StartSessionRequest['items'],
) {
  const id = randomUUID();
  const session = await ctx.start.execute(U, {
    id,
    workoutTemplateId: templateId,
    startedAt: ctx.clock.now().toISOString(),
    items,
  });
  for (const item of session.items) {
    await ctx.save.execute(U, id, item.exerciseLogId, {
      status: 'DONE',
      sets: [1, 2].map((n) => ({ setNumber: n, loadKg: load, reps, completed: true })),
    });
  }
  ctx.clock.set(new Date(ctx.clock.now().getTime() + 3600_000).toISOString());
  return ctx.finish.execute(U, id, ctx.clock.now());
}

describe('training use cases', () => {
  let ctx: Ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('home: new user gets PLAN_4X at position 0 and calendar info', async () => {
    const home = await ctx.home.execute(U);
    expect(home.activePlan.code).toBe('PLAN_4X');
    expect(home.nextWorkout.name).toBe('Superior A');
    expect(home.nextWorkout.exerciseCount).toBe(2);
    expect(home.calendarWorkoutToday?.name).toBe('Superior A');
    expect(home.isCalendarRestDay).toBe(false);
    expect(home.sequence.find((s) => s.isNext)?.position).toBe(0);
  });

  it('pending workout stays next when a calendar day is skipped (no training)', async () => {
    ctx.clock.set('2026-12-08T21:00:00Z'); // Tuesday — calendar says Inferior A
    const home = await ctx.home.execute(U);
    expect(home.nextWorkout.name).toBe('Superior A');
    expect(home.calendarWorkoutToday?.name).toBe('Inferior A');
  });

  it('finish advances the pointer and shows completedToday; next session shows lastPerformance', async () => {
    await doWorkout(ctx, T[0]!, 12);
    const home = await ctx.home.execute(U);
    expect(home.nextWorkout.name).toBe('Inferior A');
    expect(home.completedToday?.workoutName).toBe('Superior A');

    ctx.clock.set('2026-12-10T21:00:00Z');
    const s = await ctx.start.execute(U, {
      id: randomUUID(),
      workoutTemplateId: T[0]!,
      startedAt: ctx.clock.now().toISOString(),
    });
    expect(s.items[0]!.lastPerformance?.sets).toHaveLength(2);
    expect(s.items[0]!.lastPerformance?.date).toBe('2026-12-07');
    expect(s.items[0]!.progressionHint).toBe('INCREASE_LOAD');
  });

  it('out-of-order workout moves the pointer after it', async () => {
    await doWorkout(ctx, T[2]!);
    expect((await ctx.home.execute(U)).nextWorkout.position).toBe(3);
  });

  it('discard does not move the pointer', async () => {
    const id = randomUUID();
    await ctx.start.execute(U, {
      id,
      workoutTemplateId: T[0]!,
      startedAt: ctx.clock.now().toISOString(),
    });
    await ctx.discard.execute(U, id);
    await ctx.discard.execute(U, id); // idempotent
    const home = await ctx.home.execute(U);
    expect(home.nextWorkout.position).toBe(0);
    expect(home.inProgressSession).toBeNull();
  });

  it('start is idempotent by id and rejects a second in-progress session', async () => {
    const id = randomUUID();
    const input = { id, workoutTemplateId: T[0]!, startedAt: ctx.clock.now().toISOString() };
    const a = await ctx.start.execute(U, input);
    const b = await ctx.start.execute(U, input);
    expect(b.items.map((i) => i.exerciseLogId)).toEqual(a.items.map((i) => i.exerciseLogId));
    await expect(ctx.start.execute(U, { ...input, id: randomUUID() })).rejects.toBeInstanceOf(
      SessionAlreadyInProgressError,
    );
    expect((await ctx.current.execute(U)).id).toBe(id);
  });

  it('skip advances pointer, is idempotent with an id, and shows in history', async () => {
    const skipId = randomUUID();
    await ctx.skip.execute(U, { id: skipId });
    await ctx.skip.execute(U, { id: skipId });
    expect((await ctx.home.execute(U)).nextWorkout.position).toBe(1);
    const h = await ctx.history.execute(U, { limit: 10 });
    expect(h.items).toHaveLength(1);
    expect(h.items[0]).toMatchObject({ kind: 'skip', workoutName: 'Superior A' });
  });

  it('switch plan: blocked during a session; keeps history; finishing old-plan session keeps pointer', async () => {
    await doWorkout(ctx, T[0]!);
    const id = randomUUID();
    await ctx.start.execute(U, {
      id,
      workoutTemplateId: T[1]!,
      startedAt: ctx.clock.now().toISOString(),
    });
    await expect(ctx.switchPlan.execute(U, { planCode: 'PLAN_5X' })).rejects.toBeInstanceOf(
      CannotSwitchPlanWithSessionInProgressError,
    );
    await ctx.discard.execute(U, id);
    await ctx.switchPlan.execute(U, { planCode: 'PLAN_5X', startPosition: 2 });
    const home = await ctx.home.execute(U);
    expect(home.activePlan.code).toBe('PLAN_5X');
    expect(home.nextWorkout.position).toBe(2);
    expect((await ctx.history.execute(U, { limit: 10 })).items).toHaveLength(1);

    // A 4x workout done manually (plan not active) does not move the 5x pointer.
    await doWorkout(ctx, T[3]!);
    expect((await ctx.home.execute(U)).nextWorkout.position).toBe(2);
  });

  it('history paginates with a cursor, newest first', async () => {
    for (let i = 0; i < 3; i++) await doWorkout(ctx, T[i]!);
    const p1 = await ctx.history.execute(U, { limit: 2 });
    expect(p1.items.map((i) => i.workoutName)).toEqual(['Superior B', 'Inferior A']);
    const p2 = await ctx.history.execute(U, { limit: 2, cursor: p1.nextCursor! });
    expect(p2.items.map((i) => i.workoutName)).toEqual(['Superior A']);
    expect(p2.nextCursor).toBeNull();
  });

  it('exercise history lists executions with best set', async () => {
    await doWorkout(ctx, T[0]!, 10, 16);
    await doWorkout(ctx, T[0]!, 8, 18);
    const h = await ctx.exerciseHistory.execute(U, 'supino', 10);
    expect(h.entries).toHaveLength(2);
    expect(h.entries[0]!.bestSet?.loadKg).toBe(18);
  });

  it('other users cannot read or write a session', async () => {
    const id = randomUUID();
    const s = await ctx.start.execute(U, {
      id,
      workoutTemplateId: T[0]!,
      startedAt: ctx.clock.now().toISOString(),
    });
    await expect(
      ctx.save.execute('intruder', id, s.items[0]!.exerciseLogId, { status: 'DONE', sets: [] }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(ctx.finish.execute('intruder', id, ctx.clock.now())).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  describe('auto mode', () => {
    const autoItems = (home: HomeResponse, category: 'PUSH' | 'PULL' | 'LEGS') =>
      home
        .auto!.workouts.find((w) => w.category === category)!
        .items.map((i) => ({
          exerciseId: i.exercise.id,
          sets: i.target.sets,
          targetType: i.target.type,
          targetMin: i.target.min,
          targetMax: i.target.max,
          restSeconds: i.target.restSeconds,
        }));

    it('recommends a generated workout and rotates Push → Pull → Legs', async () => {
      await ctx.switchPlan.execute(U, { planCode: 'PLAN_AUTO' });
      let home = await ctx.home.execute(U);
      expect(home.mode).toBe('AUTO');
      expect(home.isCalendarRestDay).toBe(false);
      expect(home.calendarWorkoutToday).toBeNull();
      expect(home.auto?.recommended).toBe('PUSH');
      expect(home.nextWorkout.name).toBe('PUSH (Auto)');
      const push = home.auto!.workouts.find((w) => w.category === 'PUSH')!;
      expect(push.items.map((i) => i.exercise.slug)).toEqual([
        'auto-supino',
        'auto-triceps',
        'auto-prancha',
      ]);
      expect(home.nextWorkout.exerciseCount).toBe(3);

      const done = await doWorkout(
        ctx,
        home.nextWorkout.templateId,
        10,
        16,
        autoItems(home, 'PUSH'),
      );
      expect(done.workoutName).toBe('PUSH (Auto)');
      expect(done.items.map((i) => i.exercise.slug)).toContain('auto-supino');

      ctx.clock.set('2026-12-08T21:00:00Z');
      home = await ctx.home.execute(U);
      expect(home.auto?.recommended).toBe('PULL');
      expect(home.auto?.categories.find((c) => c.category === 'PUSH')).toMatchObject({
        daysAgo: 1,
        resting: true,
      });
      // core was done yesterday: it rests too
      expect(autoItems(home, 'PULL')).toHaveLength(2);
      await doWorkout(ctx, home.nextWorkout.templateId, 10, 16, autoItems(home, 'PULL'));

      ctx.clock.set('2026-12-09T21:00:00Z');
      expect((await ctx.home.execute(U)).auto?.recommended).toBe('LEGS');
    });

    it('fixed-plan history counts: yesterday’s chest day rests the whole Push category', async () => {
      await doWorkout(ctx, T[0]!, 10, 16); // e1/e2 are not auto exercises: no effect
      await ctx.switchPlan.execute(U, { planCode: 'PLAN_AUTO' });
      const home = await ctx.home.execute(U);
      await doWorkout(ctx, home.nextWorkout.templateId, 10, 16, [autoItems(home, 'PUSH')[1]!]);
      ctx.clock.set('2026-12-08T12:00:00Z');
      const next = await ctx.home.execute(U);
      expect(next.auto?.categories.find((c) => c.category === 'PUSH')?.resting).toBe(true);
      expect(next.auto?.recommended).toBe('PULL');
    });

    it('rejects an auto session without exercises', async () => {
      await ctx.switchPlan.execute(U, { planCode: 'PLAN_AUTO' });
      const home = await ctx.home.execute(U);
      await expect(
        ctx.start.execute(U, {
          id: randomUUID(),
          workoutTemplateId: home.nextWorkout.templateId,
          startedAt: ctx.clock.now().toISOString(),
        }),
      ).rejects.toBeInstanceOf(ValidationError);
    });
  });
});
