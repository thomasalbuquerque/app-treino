import { describe, expect, it } from 'vitest';
import { CannotSwitchPlanWithSessionInProgressError } from '../errors.js';
import { UserProgram } from '../user-program.aggregate.js';
import { PLAN_4X, PLAN_5X } from './fixtures.js';

const now = new Date('2026-12-07T12:00:00Z');

describe('UserProgram', () => {
  it('rule 1: starts on the given plan at position 0', () => {
    const p = UserProgram.startOn('u1', PLAN_4X, now);
    expect(p.activePlanId).toBe(PLAN_4X.id);
    expect(p.nextWorkoutPosition).toBe(0);
    expect(p.nextWorkout(PLAN_4X).code).toBe('UPPER_A');
  });

  it('rule 3: finishing workout k moves pointer to k+1', () => {
    const p = UserProgram.startOn('u1', PLAN_4X, now);
    p.registerFinishedWorkout(PLAN_4X.id, 0, PLAN_4X);
    expect(p.nextWorkout(PLAN_4X).code).toBe('LOWER_A');
  });

  it('rule 3: wraps around at the end of the sequence', () => {
    const p = UserProgram.restore({
      userId: 'u1',
      activePlanId: PLAN_4X.id,
      nextWorkoutPosition: 3,
      activatedAt: now,
    });
    p.registerFinishedWorkout(PLAN_4X.id, 3, PLAN_4X);
    expect(p.nextWorkoutPosition).toBe(0);
  });

  it('rule 3: out-of-order workout sets pointer to its successor', () => {
    const p = UserProgram.startOn('u1', PLAN_4X, now);
    p.registerFinishedWorkout(PLAN_4X.id, 2, PLAN_4X);
    expect(p.nextWorkoutPosition).toBe(3);
  });

  it('rule 4: skipping advances one step and returns the skipped workout', () => {
    const p = UserProgram.restore({
      userId: 'u1',
      activePlanId: PLAN_4X.id,
      nextWorkoutPosition: 3,
      activatedAt: now,
    });
    const skipped = p.skipNext(PLAN_4X);
    expect(skipped.code).toBe('LOWER_B');
    expect(p.nextWorkoutPosition).toBe(0);
  });

  it('rule 6: switching plan sets new plan and chosen start position', () => {
    const p = UserProgram.startOn('u1', PLAN_4X, now);
    p.switchPlan(PLAN_5X, { startPosition: 2, hasSessionInProgress: false, now });
    expect(p.activePlanId).toBe(PLAN_5X.id);
    expect(p.nextWorkout(PLAN_5X).code).toBe('LOWER_FULL');
  });

  it('rule 6: default start position is 0', () => {
    const p = UserProgram.startOn('u1', PLAN_4X, now);
    p.switchPlan(PLAN_5X, { hasSessionInProgress: false, now });
    expect(p.nextWorkoutPosition).toBe(0);
  });

  it('rule 6: cannot switch with a session in progress', () => {
    const p = UserProgram.startOn('u1', PLAN_4X, now);
    expect(() => p.switchPlan(PLAN_5X, { hasSessionInProgress: true, now })).toThrow(
      CannotSwitchPlanWithSessionInProgressError,
    );
    expect(p.activePlanId).toBe(PLAN_4X.id);
  });

  it('rule 6: rejects out-of-range start position', () => {
    const p = UserProgram.startOn('u1', PLAN_4X, now);
    expect(() =>
      p.switchPlan(PLAN_5X, { startPosition: 5, hasSessionInProgress: false, now }),
    ).toThrow();
  });

  it('rule 7: finishing a session from a non-active plan does not move the pointer', () => {
    const p = UserProgram.startOn('u1', PLAN_5X, now);
    p.registerFinishedWorkout(PLAN_4X.id, 1, PLAN_5X);
    expect(p.nextWorkoutPosition).toBe(0);
  });
});
