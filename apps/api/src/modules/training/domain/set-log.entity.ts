import { DurationSeconds, Reps, Weight } from './value-objects/index.js';
import { ValidationError } from '../../../shared/domain/index.js';

export interface SetLogProps {
  setNumber: number;
  loadKg: number | null;
  reps: number | null;
  durationSeconds: number | null;
  completed: boolean;
}

/** One set. Identified within its ExerciseLog by `setNumber`. */
export class SetLog {
  private constructor(
    readonly setNumber: number,
    readonly load: Weight | null,
    readonly reps: Reps | null,
    readonly duration: DurationSeconds | null,
    readonly completed: boolean,
  ) {}

  static create(p: SetLogProps): SetLog {
    if (!Number.isInteger(p.setNumber) || p.setNumber < 1) {
      throw new ValidationError('Número da série inválido');
    }
    return new SetLog(
      p.setNumber,
      p.loadKg == null ? null : Weight.create(p.loadKg),
      p.reps == null ? null : Reps.create(p.reps),
      p.durationSeconds == null ? null : DurationSeconds.create(p.durationSeconds),
      p.completed,
    );
  }

  toProps(): SetLogProps {
    return {
      setNumber: this.setNumber,
      loadKg: this.load?.kg ?? null,
      reps: this.reps?.value ?? null,
      durationSeconds: this.duration?.value ?? null,
      completed: this.completed,
    };
  }
}
