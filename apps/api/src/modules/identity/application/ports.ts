export interface PasswordHasher {
  hash(plain: string): Promise<string>;
  verify(hash: string, plain: string): Promise<boolean>;
}
export const PASSWORD_HASHER = Symbol('PasswordHasher');

export interface TokenService {
  signAccessToken(userId: string): Promise<string>;
  /** Returns the user id, or null if invalid/expired. */
  verifyAccessToken(token: string): Promise<string | null>;
  /** Opaque random refresh token and its hash (only the hash is stored). */
  generateRefreshToken(): { token: string; hash: string };
  hashRefreshToken(token: string): string;
}
export const TOKEN_SERVICE = Symbol('TokenService');

/** Called after a user is created so other contexts can initialize state (UserProgram). */
export interface UserOnboarding {
  onUserCreated(userId: string): Promise<void>;
}
export const USER_ONBOARDING = Symbol('UserOnboarding');

export interface AuthSettings {
  allowSignup: boolean;
  refreshTokenTtlDays: number;
}
export const AUTH_SETTINGS = Symbol('AuthSettings');
