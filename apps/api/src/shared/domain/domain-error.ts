import type { ErrorCode } from '@treino/contracts';

/** Base class for every business-rule violation. Mapped to HTTP in the presentation layer. */
export abstract class DomainError extends Error {
  abstract readonly code: ErrorCode;
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class ValidationError extends DomainError {
  readonly code = 'VALIDATION_ERROR' as const;
}

export class NotFoundError extends DomainError {
  readonly code = 'NOT_FOUND' as const;
  constructor(resource: string) {
    super(`${resource} não encontrado`);
  }
}
