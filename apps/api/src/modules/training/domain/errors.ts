import { DomainError } from '../../../shared/domain/index.js';

export class SessionAlreadyInProgressError extends DomainError {
  readonly code = 'SESSION_ALREADY_IN_PROGRESS' as const;
  constructor() {
    super('Já existe um treino em andamento');
  }
}

export class CannotSwitchPlanWithSessionInProgressError extends DomainError {
  readonly code = 'CANNOT_SWITCH_PLAN_WITH_SESSION_IN_PROGRESS' as const;
  constructor() {
    super('Finalize ou descarte o treino em andamento antes de trocar de plano');
  }
}

export class SessionNotWritableError extends DomainError {
  readonly code = 'SESSION_NOT_WRITABLE' as const;
  constructor(message = 'Este treino não pode mais ser alterado') {
    super(message);
  }
}

export class CannotFinishEmptySessionError extends DomainError {
  readonly code = 'CANNOT_FINISH_EMPTY_SESSION' as const;
  constructor() {
    super('Conclua pelo menos uma série antes de finalizar o treino');
  }
}

export class InvalidFinishTimeError extends DomainError {
  readonly code = 'INVALID_FINISH_TIME' as const;
  constructor() {
    super('O fim do treino não pode ser anterior ao início');
  }
}
