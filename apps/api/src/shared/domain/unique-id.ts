import { randomUUID } from 'node:crypto';
import { ValidationError } from './domain-error.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const UniqueId = {
  generate(): string {
    return randomUUID();
  },
  isValid(value: string): boolean {
    return UUID_RE.test(value);
  },
  assert(value: string, field = 'id'): string {
    if (!UUID_RE.test(value)) throw new ValidationError(`${field} precisa ser um UUID`);
    return value.toLowerCase();
  },
};
