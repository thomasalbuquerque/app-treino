import type { RefreshTokenRecord } from './refresh-token.js';
import type { User } from './user.entity.js';

export interface UserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  create(user: User): Promise<void>;
}
export const USER_REPOSITORY = Symbol('UserRepository');

export interface RefreshTokenRepository {
  create(token: RefreshTokenRecord): Promise<void>;
  findByHash(tokenHash: string): Promise<RefreshTokenRecord | null>;
  /** Revokes only if not already revoked. Returns true if this call revoked it. */
  revoke(id: string, at: Date): Promise<boolean>;
}
export const REFRESH_TOKEN_REPOSITORY = Symbol('RefreshTokenRepository');
