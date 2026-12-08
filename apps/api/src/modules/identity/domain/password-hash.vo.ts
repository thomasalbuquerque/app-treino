import { ValidationError, ValueObject } from '../../../shared/domain/index.js';

/** An already-hashed password (never the plain text). */
export class PasswordHash extends ValueObject<{ value: string }> {
  static fromHash(hash: string): PasswordHash {
    if (!hash || hash.length < 20) throw new ValidationError('Hash de senha inválido');
    return new PasswordHash({ value: hash });
  }
  get value(): string {
    return this.props.value;
  }
}
