import { Inject, Injectable } from '@nestjs/common';
import type { MeResponse } from '@treino/contracts';
import {
  CLOCK,
  TRANSACTION_RUNNER,
  type Clock,
  type TransactionRunner,
} from '../../../shared/application/index.js';
import { NotFoundError, UniqueId } from '../../../shared/domain/index.js';
import {
  Email,
  EmailAlreadyRegisteredError,
  InvalidCredentialsError,
  isRefreshTokenUsable,
  REFRESH_TOKEN_REPOSITORY,
  SignupDisabledError,
  UnauthenticatedError,
  User,
  USER_REPOSITORY,
  type RefreshTokenRepository,
  type UserRepository,
} from '../domain/index.js';
import {
  AUTH_SETTINGS,
  PASSWORD_HASHER,
  TOKEN_SERVICE,
  USER_ONBOARDING,
  type AuthSettings,
  type PasswordHasher,
  type TokenService,
  type UserOnboarding,
} from './ports.js';

export interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
}

export function toMe(user: User): MeResponse {
  return { id: user.id, email: user.email.value, name: user.name, timezone: user.timezone };
}

/** Shared helper: issue an access token + a stored (hashed) refresh token. */
@Injectable()
export class TokenIssuer {
  constructor(
    @Inject(TOKEN_SERVICE) private readonly tokens: TokenService,
    @Inject(REFRESH_TOKEN_REPOSITORY) private readonly refreshTokens: RefreshTokenRepository,
    @Inject(AUTH_SETTINGS) private readonly settings: AuthSettings,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async issue(userId: string): Promise<IssuedTokens> {
    const now = this.clock.now();
    const { token, hash } = this.tokens.generateRefreshToken();
    const refreshExpiresAt = new Date(
      now.getTime() + this.settings.refreshTokenTtlDays * 86_400_000,
    );
    await this.refreshTokens.create({
      id: UniqueId.generate(),
      userId,
      tokenHash: hash,
      expiresAt: refreshExpiresAt,
      revokedAt: null,
      createdAt: now,
    });
    return {
      accessToken: await this.tokens.signAccessToken(userId),
      refreshToken: token,
      refreshExpiresAt,
    };
  }
}

@Injectable()
export class RegisterUser {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasher,
    @Inject(USER_ONBOARDING) private readonly onboarding: UserOnboarding,
    @Inject(AUTH_SETTINGS) private readonly settings: AuthSettings,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
    @Inject(CLOCK) private readonly clock: Clock,
    private readonly issuer: TokenIssuer,
  ) {}

  async execute(input: { email: string; password: string; name?: string }) {
    if (!this.settings.allowSignup) throw new SignupDisabledError();
    const email = Email.create(input.email);
    const passwordHash = await this.hasher.hash(input.password);
    const user = await this.tx.run(async () => {
      if (await this.users.findByEmail(email.value)) throw new EmailAlreadyRegisteredError();
      const user = User.create({
        id: UniqueId.generate(),
        email: email.value,
        passwordHash,
        name: input.name ?? null,
        createdAt: this.clock.now(),
      });
      await this.users.create(user);
      await this.onboarding.onUserCreated(user.id);
      return user;
    });
    return { user: toMe(user), tokens: await this.issuer.issue(user.id) };
  }
}

@Injectable()
export class Login {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasher,
    private readonly issuer: TokenIssuer,
  ) {}

  // Verifying against a real hash when the email is unknown keeps response timing similar.
  private dummyHash?: Promise<string>;

  async execute(input: { email: string; password: string }) {
    let email: string;
    try {
      email = Email.create(input.email).value;
    } catch {
      throw new InvalidCredentialsError();
    }
    const user = await this.users.findByEmail(email);
    const ok = await this.hasher
      .verify(
        user?.passwordHash.value ?? (await (this.dummyHash ??= this.hasher.hash('not-a-password'))),
        input.password,
      )
      .catch(() => false);
    if (!user || !ok) throw new InvalidCredentialsError();
    return { user: toMe(user), tokens: await this.issuer.issue(user.id) };
  }
}

/** Rotates the refresh token: the presented one is revoked and a new pair issued. */
@Injectable()
export class RefreshSession {
  constructor(
    @Inject(TOKEN_SERVICE) private readonly tokens: TokenService,
    @Inject(REFRESH_TOKEN_REPOSITORY) private readonly refreshTokens: RefreshTokenRepository,
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
    @Inject(CLOCK) private readonly clock: Clock,
    private readonly issuer: TokenIssuer,
  ) {}

  execute(refreshToken: string | undefined) {
    if (!refreshToken) throw new UnauthenticatedError();
    return this.tx.run(async () => {
      const now = this.clock.now();
      const record = await this.refreshTokens.findByHash(
        this.tokens.hashRefreshToken(refreshToken),
      );
      if (!record || !isRefreshTokenUsable(record, now)) throw new UnauthenticatedError();
      // Conditional revoke guards against two concurrent refreshes with the same token.
      if (!(await this.refreshTokens.revoke(record.id, now))) throw new UnauthenticatedError();
      const user = await this.users.findById(record.userId);
      if (!user) throw new UnauthenticatedError();
      return { user: toMe(user), tokens: await this.issuer.issue(user.id) };
    });
  }
}

@Injectable()
export class Logout {
  constructor(
    @Inject(TOKEN_SERVICE) private readonly tokens: TokenService,
    @Inject(REFRESH_TOKEN_REPOSITORY) private readonly refreshTokens: RefreshTokenRepository,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async execute(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) return;
    const record = await this.refreshTokens.findByHash(this.tokens.hashRefreshToken(refreshToken));
    if (record && !record.revokedAt) await this.refreshTokens.revoke(record.id, this.clock.now());
  }
}

@Injectable()
export class GetMe {
  constructor(@Inject(USER_REPOSITORY) private readonly users: UserRepository) {}

  async execute(userId: string): Promise<MeResponse> {
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundError('Usuário');
    return toMe(user);
  }
}
