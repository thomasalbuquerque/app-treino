import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { IS_PUBLIC, type AuthenticatedRequest } from '../../../shared/presentation/index.js';
import { UnauthenticatedError } from '../domain/index.js';
import { TOKEN_SERVICE, type TokenService } from '../application/ports.js';
import { ACCESS_COOKIE } from './auth-cookies.js';

/** Global guard: requires a valid access token cookie (or Bearer header) unless @Public(). */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(TOKEN_SERVICE) private readonly tokens: TokenService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (isPublic) return true;

    const req = ctx.switchToHttp().getRequest<Request & AuthenticatedRequest>();
    const header = req.headers.authorization;
    const token =
      (req.cookies as Record<string, string> | undefined)?.[ACCESS_COOKIE] ??
      (header?.startsWith('Bearer ') ? header.slice(7) : undefined);
    const userId = token ? await this.tokens.verifyAccessToken(token) : null;
    if (!userId) throw new UnauthenticatedError();
    req.userId = userId;
    return true;
  }
}
