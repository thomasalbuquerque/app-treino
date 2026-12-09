// Loaded before each e2e file: point the app to the test database.
import 'dotenv/config';

process.env.DATABASE_URL =
  process.env.DATABASE_URL_TEST ?? 'postgresql://postgres:postgres@localhost:5433/treino_test';
process.env.JWT_ACCESS_SECRET ??= 'e2e-secret-0123456789abcdef';
process.env.ALLOW_SIGNUP = 'true';
process.env.COOKIE_SECURE = 'false';
process.env.NODE_ENV = 'test';
