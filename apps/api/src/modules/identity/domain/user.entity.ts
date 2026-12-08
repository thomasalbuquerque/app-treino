import { AggregateRoot, isValidTimeZone, ValidationError } from '../../../shared/domain/index.js';
import { Email } from './email.vo.js';
import { PasswordHash } from './password-hash.vo.js';

export const DEFAULT_TIMEZONE = 'America/Sao_Paulo';

export interface UserProps {
  id: string;
  email: string;
  passwordHash: string;
  name: string | null;
  timezone: string;
  createdAt: Date;
}

export class User extends AggregateRoot {
  private constructor(
    id: string,
    readonly email: Email,
    readonly passwordHash: PasswordHash,
    readonly name: string | null,
    readonly timezone: string,
    readonly createdAt: Date,
  ) {
    super(id);
  }

  static create(p: Omit<UserProps, 'timezone'> & { timezone?: string }): User {
    const tz = p.timezone ?? DEFAULT_TIMEZONE;
    if (!isValidTimeZone(tz)) throw new ValidationError('Fuso horário inválido');
    const name = p.name?.trim() || null;
    return new User(
      p.id,
      Email.create(p.email),
      PasswordHash.fromHash(p.passwordHash),
      name,
      tz,
      p.createdAt,
    );
  }

  static restore(p: UserProps): User {
    return User.create(p);
  }

  toProps(): UserProps {
    return {
      id: this.id,
      email: this.email.value,
      passwordHash: this.passwordHash.value,
      name: this.name,
      timezone: this.timezone,
      createdAt: this.createdAt,
    };
  }
}
