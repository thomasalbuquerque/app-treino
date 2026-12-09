import {
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { ErrorCode, ErrorResponse } from '@treino/contracts';
import type { Response } from 'express';
import { ZodError } from 'zod';
import { DomainError } from '../domain/index.js';

const STATUS_BY_CODE: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHENTICATED: 401,
  INVALID_CREDENTIALS: 401,
  SIGNUP_DISABLED: 403,
  NOT_FOUND: 404,
  EMAIL_ALREADY_REGISTERED: 409,
  SESSION_ALREADY_IN_PROGRESS: 409,
  CANNOT_SWITCH_PLAN_WITH_SESSION_IN_PROGRESS: 409,
  SESSION_NOT_WRITABLE: 409,
  CANNOT_FINISH_EMPTY_SESSION: 422,
  INVALID_FINISH_TIME: 422,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_ERROR: 500,
};

/** Maps domain errors, zod errors and Nest HTTP errors to `{ error: { code, message } }`. */
@Catch()
export class DomainExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('Errors');

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const [status, body] = this.toResponse(exception);
    if (status >= 500) this.logger.error(exception);
    res.status(status).json(body);
  }

  private toResponse(e: unknown): [number, ErrorResponse] {
    const out = (code: ErrorCode, message: string): [number, ErrorResponse] => [
      STATUS_BY_CODE[code],
      { error: { code, message } },
    ];
    if (e instanceof DomainError) return out(e.code, e.message);
    if (e instanceof ZodError) {
      const first = e.issues[0];
      const where = first?.path.length ? `${first.path.join('.')}: ` : '';
      return out('VALIDATION_ERROR', `Dados inválidos. ${where}${first?.message ?? ''}`.trim());
    }
    if (e instanceof ThrottlerException) {
      return out('TOO_MANY_REQUESTS', 'Muitas tentativas. Aguarde um pouco e tente de novo.');
    }
    if (e instanceof HttpException) {
      const status = e.getStatus();
      const code: ErrorCode =
        status === 401
          ? 'UNAUTHENTICATED'
          : status === 404
            ? 'NOT_FOUND'
            : status === 400
              ? 'VALIDATION_ERROR'
              : 'INTERNAL_ERROR';
      return [status, { error: { code, message: e.message } }];
    }
    return [
      HttpStatus.INTERNAL_SERVER_ERROR,
      { error: { code: 'INTERNAL_ERROR', message: 'Erro inesperado' } },
    ];
  }
}
