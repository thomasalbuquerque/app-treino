import type { ExerciseLogStatus } from '@treino/contracts';
import { Entity, ValidationError } from '../../../shared/domain/index.js';
import { SetLog, type SetLogProps } from './set-log.entity.js';
import { Target, type TargetProps } from './value-objects/index.js';

export interface ExerciseLogProps {
  id: string;
  exerciseId: string;
  position: number;
  status: ExerciseLogStatus;
  target: TargetProps;
  notes: string | null;
  completedAt: Date | null;
  sets: SetLogProps[];
}

export class ExerciseLog extends Entity {
  private constructor(
    id: string,
    readonly exerciseId: string,
    readonly position: number,
    private _status: ExerciseLogStatus,
    readonly target: Target,
    private _notes: string | null,
    private _completedAt: Date | null,
    private _sets: SetLog[],
  ) {
    super(id);
  }

  static create(p: ExerciseLogProps): ExerciseLog {
    return new ExerciseLog(
      p.id,
      p.exerciseId,
      p.position,
      p.status,
      Target.create(p.target),
      p.notes,
      p.completedAt,
      ExerciseLog.buildSets(p.sets),
    );
  }

  private static buildSets(sets: SetLogProps[]): SetLog[] {
    const built = sets.map((s) => SetLog.create(s)).sort((a, b) => a.setNumber - b.setNumber);
    const numbers = new Set(built.map((s) => s.setNumber));
    if (numbers.size !== built.length) throw new ValidationError('Séries com número repetido');
    return built;
  }

  get status() {
    return this._status;
  }
  get notes() {
    return this._notes;
  }
  get completedAt() {
    return this._completedAt;
  }
  get sets(): readonly SetLog[] {
    return this._sets;
  }

  hasCompletedSet(): boolean {
    return this._sets.some((s) => s.completed);
  }

  /** Replaces the whole log content (idempotent upsert semantics). */
  replace(input: {
    status: ExerciseLogStatus;
    notes: string | null;
    sets: SetLogProps[];
    completedAt: Date | null;
  }): void {
    this._sets = ExerciseLog.buildSets(input.sets);
    this._status = input.status;
    this._notes = input.notes;
    this._completedAt = input.completedAt;
  }

  /** Called when the session is finished (rule 15). */
  settleOnFinish(finishedAt: Date): void {
    if (this.hasCompletedSet()) {
      this._status = 'DONE';
      this._completedAt ??= finishedAt;
    } else {
      this._status = 'SKIPPED';
      this._completedAt = null;
    }
  }

  toProps(): ExerciseLogProps {
    return {
      id: this.id,
      exerciseId: this.exerciseId,
      position: this.position,
      status: this._status,
      target: this.target.toJSON(),
      notes: this._notes,
      completedAt: this._completedAt,
      sets: this._sets.map((s) => s.toProps()),
    };
  }
}
