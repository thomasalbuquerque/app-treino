import type { TargetType } from '@treino/contracts';
import { ValidationError, ValueObject } from '../../../../shared/domain/index.js';

export interface TargetProps {
  sets: number;
  type: TargetType;
  min: number | null;
  max: number | null;
  restSeconds: number;
}

/** Snapshot of a template item's goal (sets × reps/time range, rest). */
export class Target extends ValueObject<TargetProps> {
  static create(p: TargetProps): Target {
    if (!Number.isInteger(p.sets) || p.sets < 1) throw new ValidationError('Séries inválidas');
    if (!Number.isInteger(p.restSeconds) || p.restSeconds < 0) {
      throw new ValidationError('Descanso inválido');
    }
    if (p.type === 'NEAR_FAILURE') {
      return new Target({ ...p, min: null, max: null });
    }
    if (p.min == null || p.max == null || p.min < 0 || p.max < p.min) {
      throw new ValidationError('Faixa da meta inválida');
    }
    return new Target({ ...p });
  }

  get sets() {
    return this.props.sets;
  }
  get type() {
    return this.props.type;
  }
  get min() {
    return this.props.min;
  }
  get max() {
    return this.props.max;
  }
  get restSeconds() {
    return this.props.restSeconds;
  }
  toJSON(): TargetProps {
    return { ...this.props };
  }
}
