import { ValidationError, ValueObject } from '../../../../shared/domain/index.js';

export class DurationSeconds extends ValueObject<{ value: number }> {
  static create(value: number): DurationSeconds {
    if (!Number.isInteger(value) || value < 0 || value > 36000) {
      throw new ValidationError('Duração inválida');
    }
    return new DurationSeconds({ value });
  }
  get value(): number {
    return this.props.value;
  }
}
