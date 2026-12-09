import type { CookieOptions, Response } from 'express';
import type { AppConfig } from '../../../shared/infrastructure/config.js';
import type { IssuedTokens } from '../application/use-cases.js';

export const ACCESS_COOKIE = 'treino_at';
export const REFRESH_COOKIE = 'treino_rt';

/** httpOnly, SameSite=Lax, Path=/, no Domain (first-party on the web origin via proxy). */
function base(config: AppConfig): CookieOptions {
  return { httpOnly: true, secure: config.cookieSecure, sameSite: 'lax', path: '/' };
}

export function setAuthCookies(res: Response, tokens: IssuedTokens, config: AppConfig) {
  res.cookie(ACCESS_COOKIE, tokens.accessToken, {
    ...base(config),
    maxAge: config.accessTokenTtlSeconds * 1000,
  });
  res.cookie(REFRESH_COOKIE, tokens.refreshToken, {
    ...base(config),
    expires: tokens.refreshExpiresAt,
  });
}

export function clearAuthCookies(res: Response, config: AppConfig) {
  res.clearCookie(ACCESS_COOKIE, base(config));
  res.clearCookie(REFRESH_COOKIE, base(config));
}
