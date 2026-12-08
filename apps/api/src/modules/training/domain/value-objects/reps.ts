import { ValidationError, ValueObject } from '../../../../shared/domain/index.js';

export class Reps extends ValueObject<{ value: number }> {
  static create(value: number): Reps {
    if (!Number.isInteger(value) || value < 0 || value > 1000) {
      throw new ValidationError('Repetições inválidas');
    }
    return new Reps({ value });
  }
  get value(): number {
    return this.props.value;
  }
}
