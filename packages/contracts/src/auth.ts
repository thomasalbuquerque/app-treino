import { z } from 'zod';

export const LoginRequest = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(200),
});
export type LoginRequest = z.infer<typeof LoginRequest>;

export const RegisterRequest = z.object({
  email: z.email().max(254),
  password: z.string().min(8, 'A senha precisa ter pelo menos 8 caracteres').max(200),
  name: z.string().trim().min(1).max(100).optional(),
});
export type RegisterRequest = z.infer<typeof RegisterRequest>;

export const MeResponse = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string().nullable(),
  timezone: z.string(),
});
export type MeResponse = z.infer<typeof MeResponse>;

export const AuthResponse = z.object({ user: MeResponse });
export type AuthResponse = z.infer<typeof AuthResponse>;

export const HealthResponse = z.object({
  status: z.literal('ok'),
  database: z.literal('ok'),
});
export type HealthResponse = z.infer<typeof HealthResponse>;
