import { z } from 'zod';

const bool = z.enum(['true', 'false', '1', '0']).transform((v) => v === 'true' || v === '1');

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL é obrigatória'),
  PORT: z.coerce.number().int().positive().default(3001),
  JWT_ACCESS_SECRET: z
    .string()
    .min(16, 'JWT_ACCESS_SECRET precisa ter pelo menos 16 caracteres')
    .refine((v) => v !== 'change-me', 'Defina um JWT_ACCESS_SECRET de verdade'),
  ACCESS_TOKEN_TTL: z
    .string()
    .regex(/^\d+[smhd]$/, 'Use o formato 15m, 1h, 30s…')
    .default('15m'),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  ALLOW_SIGNUP: bool.optional(),
  COOKIE_SECURE: bool.optional(),
  WEB_ORIGIN: z.string().url().optional(),
  TRUST_PROXY: bool.default(true),
});

export interface AppConfig {
  nodeEnv: 'development' | 'test' | 'production';
  databaseUrl: string;
  port: number;
  jwtAccessSecret: string;
  accessTokenTtlSeconds: number;
  refreshTokenTtlDays: number;
  allowSignup: boolean;
  cookieSecure: boolean;
  webOrigin: string | undefined;
  trustProxy: boolean;
}

export const APP_CONFIG = Symbol('AppConfig');

export function parseDuration(value: string): number {
  const m = /^(\d+)([smhd])$/.exec(value);
  if (!m) throw new Error(`Invalid duration ${value}`);
  const mult = { s: 1, m: 60, h: 3600, d: 86400 }[m[2] as 's' | 'm' | 'h' | 'd'];
  return Number(m[1]) * mult;
}

/** Validates env at startup and fails with a readable message. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Variáveis de ambiente inválidas:\n${lines.join('\n')}`);
  }
  const e = parsed.data;
  const isProd = e.NODE_ENV === 'production';
  return {
    nodeEnv: e.NODE_ENV,
    databaseUrl: e.DATABASE_URL,
    port: e.PORT,
    jwtAccessSecret: e.JWT_ACCESS_SECRET,
    accessTokenTtlSeconds: parseDuration(e.ACCESS_TOKEN_TTL),
    refreshTokenTtlDays: e.REFRESH_TOKEN_TTL_DAYS,
    allowSignup: e.ALLOW_SIGNUP ?? !isProd,
    cookieSecure: e.COOKIE_SECURE ?? isProd,
    webOrigin: e.WEB_ORIGIN,
    trustProxy: e.TRUST_PROXY,
  };
}
