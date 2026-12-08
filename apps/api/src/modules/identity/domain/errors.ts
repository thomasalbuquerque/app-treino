import { DomainError } from '../../../shared/domain/index.js';

export class InvalidCredentialsError extends DomainError {
  readonly code = 'INVALID_CREDENTIALS' as const;
  constructor() {
    super('Email ou senha incorretos');
  }
}

export class UnauthenticatedError extends DomainError {
  readonly code = 'UNAUTHENTICATED' as const;
  constructor(message = 'Sessão expirada. Entre novamente.') {
    super(message);
  }
}

export class SignupDisabledError extends DomainError {
  readonly code = 'SIGNUP_DISABLED' as const;
  constructor() {
    super('Cadastro desativado');
  }
}

export class EmailAlreadyRegisteredError extends DomainError {
  readonly code = 'EMAIL_ALREADY_REGISTERED' as const;
  constructor() {
    super('Não foi possível concluir o cadastro');
  }
}
