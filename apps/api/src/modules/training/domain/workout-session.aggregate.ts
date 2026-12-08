import type { ExerciseLogStatus, SessionStatus } from '@treino/contracts';
import { AggregateRoot, UniqueId, ValidationError } from '../../../shared/domain/index.js';
import {
  CannotFinishEmptySessionError,
  InvalidFinishTimeError,
  SessionAlreadyInProgressError,
  SessionNotWritableError,
} from './errors.js';
import { ExerciseLog, type ExerciseLogProps } from './exercise-log.entity.js';
import type { SetLogProps } from './set-log.entity.js';
import type { TemplateSnapshot } from './plan.js';

export interface WorkoutSessionProps {
  id: string;
  userId: string;
  planId: string;
  workoutTemplateId: string;
  workoutName: string;
  status: SessionStatus;
  startedAt: Date;
  finishedAt: Date | null;
  exerciseLogs: ExerciseLogProps[];
}

export interface SaveExerciseLogInput {
  status: ExerciseLogStatus;
  notes?: string | null;
  sets: SetLogProps[];
}

/** One execution of a workout. Rules 11–16 of the spec. */
export class WorkoutSession extends AggregateRoot {
  private constructor(
    id: string,
    readonly userId: string,
    readonly planId: string,
    readonly workoutTemplateId: string,
    readonly workoutName: string,
    private _status: SessionStatus,
    readonly startedAt: Date,
    private _finishedAt: Date | null,
    private readonly _logs: ExerciseLog[],
  ) {
    super(id);
  }

  static restore(p: WorkoutSessionProps): WorkoutSession {
    return new WorkoutSession(
      p.id,
      p.userId,
      p.planId,
      p.workoutTemplateId,
      p.workoutName,
      p.status,
      p.startedAt,
      p.finishedAt,
      p.exerciseLogs.map((l) => ExerciseLog.create(l)).sort((a, b) => a.position - b.position),
    );
  }

  /**
   * Rules 11–13: start a session for a template, snapshotting each item's target.
   * `exerciseLogIds` are client-generated (one per template item, in order) so offline writes
   * can reference them; missing ids are generated here.
   */
  static start(input: {
    id: string;
    userId: string;
    template: TemplateSnapshot;
    startedAt: Date;
    exerciseLogIds?: string[];
    hasOtherSessionInProgress: boolean;
  }): WorkoutSession {
    if (input.hasOtherSessionInProgress) throw new SessionAlreadyInProgressError();
    const id = UniqueId.assert(input.id, 'id da sessão');
    const items = [...input.template.items].sort((a, b) => a.position - b.position);
    const ids = input.exerciseLogIds ?? [];
    if (ids.length > 0 && ids.length !== items.length) {
      throw new ValidationError('Quantidade de ids de exercícios não confere com o treino');
    }
    if (new Set(ids).size !== ids.length) throw new ValidationError('Ids de exercício repetidos');

    const logs = items.map((item, i) =>
      ExerciseLog.create({
        id: ids[i] ? UniqueId.assert(ids[i], 'id do exercício') : UniqueId.generate(),
        exerciseId: item.exerciseId,
        position: item.position,
        status: 'PENDING',
        target: {
          sets: item.sets,
          type: item.targetType,
          min: item.targetMin,
          max: item.targetMax,
          restSeconds: item.restSeconds,
        },
        notes: null,
        completedAt: null,
        sets: [],
      }),
    );

    return new WorkoutSession(
      id,
      input.userId,
      input.template.planId,
      input.template.id,
      input.template.name,
      'IN_PROGRESS',
      input.startedAt,
      null,
      logs,
    );
  }

  get status() {
    return this._status;
  }
  get finishedAt() {
    return this._finishedAt;
  }
  get exerciseLogs(): readonly ExerciseLog[] {
    return this._logs;
  }

  isInProgress() {
    return this._status === 'IN_PROGRESS';
  }

  findLog(exerciseLogId: string): ExerciseLog | undefined {
    return this._logs.find((l) => l.id === exerciseLogId);
  }

  /**
   * Rule 14: logs are writable while IN_PROGRESS and after COMPLETED (corrections from history).
   * DISCARDED sessions reject writes.
   */
  saveExerciseLog(exerciseLogId: string, input: SaveExerciseLogInput, now: Date): ExerciseLog {
    if (this._status === 'DISCARDED') throw new SessionNotWritableError();
    const log = this.findLog(exerciseLogId);
    if (!log) throw new ValidationError('Exercício não pertence a este treino');

    const sets = input.sets;
    const hasCompleted = sets.some((s) => s.completed);
    let status = input.status;
    let completedAt: Date | null;

    if (this._status === 'COMPLETED') {
      // A finished session must stay consistent with rule 15.
      status = hasCompleted ? 'DONE' : 'SKIPPED';
      completedAt = hasCompleted ? (log.completedAt ?? this._finishedAt) : null;
    } else {
      completedAt = status === 'DONE' ? (log.completedAt ?? now) : null;
    }

    log.replace({ status, notes: input.notes ?? null, sets, completedAt });
    return log;
  }

  /** Rules 15–16. Idempotent: finishing an already completed session is a no-op. */
  finish(finishedAt: Date): { alreadyFinished: boolean } {
    if (this._status === 'COMPLETED') return { alreadyFinished: true };
    if (this._status === 'DISCARDED') throw new SessionNotWritableError();
    if (finishedAt.getTime() < this.startedAt.getTime()) throw new InvalidFinishTimeError();
    if (!this._logs.some((l) => l.hasCompletedSet())) throw new CannotFinishEmptySessionError();

    for (const log of this._logs) log.settleOnFinish(finishedAt);
    this._status = 'COMPLETED';
    this._finishedAt = finishedAt;
    return { alreadyFinished: false };
  }

  /** Rule 5 (pointer untouched — handled by not calling UserProgram). Idempotent. */
  discard(): { alreadyDiscarded: boolean } {
    if (this._status === 'DISCARDED') return { alreadyDiscarded: true };
    if (this._status === 'COMPLETED') {
      throw new SessionNotWritableError('Um treino finalizado não pode ser descartado');
    }
    this._status = 'DISCARDED';
    return { alreadyDiscarded: false };
  }

  progress(): { done: number; total: number } {
    return {
      done: this._logs.filter((l) => l.status === 'DONE').length,
      total: this._logs.length,
    };
  }

  toProps(): WorkoutSessionProps {
    return {
      id: this.id,
      userId: this.userId,
      planId: this.planId,
      workoutTemplateId: this.workoutTemplateId,
      workoutName: this.workoutName,
      status: this._status,
      startedAt: this.startedAt,
      finishedAt: this._finishedAt,
      exerciseLogs: this._logs.map((l) => l.toProps()),
    };
  }
}
