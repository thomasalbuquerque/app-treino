import { AggregateRoot, ValidationError } from '../../../shared/domain/index.js';
import type { PlanSequence } from './plan.js';
import { CannotSwitchPlanWithSessionInProgressError } from './errors.js';

export interface UserProgramProps {
  userId: string;
  activePlanId: string;
  nextWorkoutPosition: number;
  activatedAt: Date;
}

/**
 * The user's training state: which plan is active and which workout comes next.
 * Rules 1–7 of the spec.
 */
export class UserProgram extends AggregateRoot {
  private constructor(
    readonly userId: string,
    private _activePlanId: string,
    private _nextWorkoutPosition: number,
    private _activatedAt: Date,
  ) {
    super(userId);
  }

  static restore(p: UserProgramProps): UserProgram {
    return new UserProgram(p.userId, p.activePlanId, p.nextWorkoutPosition, p.activatedAt);
  }

  /** Rule 1: new users start on the default plan at position 0. */
  static startOn(userId: string, plan: PlanSequence, now: Date): UserProgram {
    UserProgram.assertPlanHasWorkouts(plan);
    return new UserProgram(userId, plan.id, 0, now);
  }

  get activePlanId() {
    return this._activePlanId;
  }
  get nextWorkoutPosition() {
    return this._nextWorkoutPosition;
  }
  get activatedAt() {
    return this._activatedAt;
  }

  /** Rule 2: the workout the pointer refers to. Clamps if the plan shrank. */
  nextWorkout(plan: PlanSequence) {
    this.assertActive(plan);
    const n = plan.workouts.length;
    return plan.workouts[this._nextWorkoutPosition % n]!;
  }

  /**
   * Rule 3 + 7: finishing a session of workout at position k of the ACTIVE plan sets the pointer
   * to (k + 1) % n, even if it was out of order. Sessions of another plan don't move it.
   */
  registerFinishedWorkout(planId: string, workoutPosition: number, plan: PlanSequence): void {
    if (planId !== this._activePlanId) return;
    this.assertActive(plan);
    this._nextWorkoutPosition = (workoutPosition + 1) % plan.workouts.length;
  }

  /** Rule 4: skip moves pointer one step. Returns the skipped workout. */
  skipNext(plan: PlanSequence) {
    const skipped = this.nextWorkout(plan);
    this._nextWorkoutPosition = (skipped.position + 1) % plan.workouts.length;
    return skipped;
  }

  /** Rule 6: switch plan, only without an in-progress session. History is untouched. */
  switchPlan(
    plan: PlanSequence,
    opts: { startPosition?: number; hasSessionInProgress: boolean; now: Date },
  ): void {
    if (opts.hasSessionInProgress) throw new CannotSwitchPlanWithSessionInProgressError();
    UserProgram.assertPlanHasWorkouts(plan);
    const start = opts.startPosition ?? 0;
    if (!Number.isInteger(start) || start < 0 || start >= plan.workouts.length) {
      throw new ValidationError('Posição inicial inválida para este plano');
    }
    this._activePlanId = plan.id;
    this._nextWorkoutPosition = start;
    this._activatedAt = opts.now;
  }

  toProps(): UserProgramProps {
    return {
      userId: this.userId,
      activePlanId: this._activePlanId,
      nextWorkoutPosition: this._nextWorkoutPosition,
      activatedAt: this._activatedAt,
    };
  }

  private assertActive(plan: PlanSequence) {
    if (plan.id !== this._activePlanId) throw new Error('Plan passed is not the active plan');
    UserProgram.assertPlanHasWorkouts(plan);
  }

  private static assertPlanHasWorkouts(plan: PlanSequence) {
    if (plan.workouts.length === 0) throw new ValidationError('Plano sem treinos');
  }
}
