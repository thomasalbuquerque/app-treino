import { ValidationError, ValueObject } from '../../../../shared/domain/index.js';

/** Load in kg: >= 0 with at most 2 decimal places. */
export class Weight extends ValueObject<{ kg: number }> {
  static create(kg: number): Weight {
    if (!Number.isFinite(kg) || kg < 0) throw new ValidationError('Carga inválida');
    const cents = Math.round(kg * 100);
    if (Math.abs(cents - kg * 100) > 1e-6) {
      throw new ValidationError('A carga aceita no máximo 2 casas decimais');
    }
    if (cents > 999999) throw new ValidationError('Carga muito alta');
    return new Weight({ kg: cents / 100 });
  }

  get kg(): number {
    return this.props.kg;
  }
}
