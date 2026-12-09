import { Body, Controller, Get, HttpCode, Inject, Post, Req, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  LoginRequest,
  RegisterRequest,
  type AuthResponse,
  type MeResponse,
} from '@treino/contracts';
import type { Request, Response } from 'express';
import { APP_CONFIG, type AppConfig } from '../../../shared/infrastructure/config.js';
import { CurrentUserId, Public, zod } from '../../../shared/presentation/index.js';
import { GetMe, Login, Logout, RefreshSession, RegisterUser } from '../application/use-cases.js';
import { clearAuthCookies, REFRESH_COOKIE, setAuthCookies } from './auth-cookies.js';

const refreshCookie = (req: Request) =>
  (req.cookies as Record<string, string> | undefined)?.[REFRESH_COOKIE];

@Controller('auth')
export class AuthController {
  constructor(
    private readonly registerUser: RegisterUser,
    private readonly login: Login,
    private readonly refresh: RefreshSession,
    private readonly logout: Logout,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('register')
  async register(
    @Body(zod(RegisterRequest)) body: RegisterRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    const { user, tokens } = await this.registerUser.execute(body);
    setAuthCookies(res, tokens, this.config);
    return { user };
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @Post('login')
  async doLogin(
    @Body(zod(LoginRequest)) body: LoginRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    const { user, tokens } = await this.login.execute(body);
    setAuthCookies(res, tokens, this.config);
    return { user };
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(200)
  @Post('refresh')
  async doRefresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    try {
      const { user, tokens } = await this.refresh.execute(refreshCookie(req));
      setAuthCookies(res, tokens, this.config);
      return { user };
    } catch (e) {
      clearAuthCookies(res, this.config);
      throw e;
    }
  }

  @Public()
  @HttpCode(204)
  @Post('logout')
  async doLogout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.logout.execute(refreshCookie(req));
    clearAuthCookies(res, this.config);
  }
}

@Controller('me')
export class MeController {
  constructor(private readonly getMe: GetMe) {}

  @Get()
  me(@CurrentUserId() userId: string): Promise<MeResponse> {
    return this.getMe.execute(userId);
  }
}
