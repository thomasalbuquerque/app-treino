import { ValidationError, ValueObject } from '../../../shared/domain/index.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class Email extends ValueObject<{ value: string }> {
  static create(raw: string): Email {
    const value = raw.trim().toLowerCase();
    if (value.length > 254 || !EMAIL_RE.test(value)) throw new ValidationError('Email inválido');
    return new Email({ value });
  }
  get value(): string {
    return this.props.value;
  }
}
