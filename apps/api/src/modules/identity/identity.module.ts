import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { TrainingModule } from '../training/training.module.js';
import { ProgramOnboarding } from '../training/infrastructure/program-onboarding.js';
import { APP_CONFIG, type AppConfig } from '../../shared/infrastructure/config.js';
import { REFRESH_TOKEN_REPOSITORY, USER_REPOSITORY } from './domain/index.js';
import {
  AUTH_SETTINGS,
  PASSWORD_HASHER,
  TOKEN_SERVICE,
  USER_ONBOARDING,
} from './application/ports.js';
import {
  GetMe,
  Login,
  Logout,
  RefreshSession,
  RegisterUser,
  TokenIssuer,
} from './application/use-cases.js';
import { Argon2Hasher } from './infrastructure/argon2-hasher.js';
import { JwtTokenService } from './infrastructure/jwt-token.service.js';
import { PrismaRefreshTokenRepository } from './infrastructure/prisma-refresh-token.repository.js';
import { PrismaUserRepository } from './infrastructure/prisma-user.repository.js';
import { AuthController, MeController } from './presentation/auth.controller.js';
import { JwtAuthGuard } from './presentation/jwt-auth.guard.js';

@Module({
  imports: [JwtModule.register({}), TrainingModule],
  controllers: [AuthController, MeController],
  providers: [
    { provide: USER_REPOSITORY, useClass: PrismaUserRepository },
    { provide: REFRESH_TOKEN_REPOSITORY, useClass: PrismaRefreshTokenRepository },
    { provide: PASSWORD_HASHER, useClass: Argon2Hasher },
    { provide: TOKEN_SERVICE, useClass: JwtTokenService },
    { provide: USER_ONBOARDING, useExisting: ProgramOnboarding },
    {
      provide: AUTH_SETTINGS,
      inject: [APP_CONFIG],
      useFactory: (c: AppConfig) => ({
        allowSignup: c.allowSignup,
        refreshTokenTtlDays: c.refreshTokenTtlDays,
      }),
    },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    TokenIssuer,
    RegisterUser,
    Login,
    RefreshSession,
    Logout,
    GetMe,
  ],
})
export class IdentityModule {}
