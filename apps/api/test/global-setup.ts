import { execSync } from 'node:child_process';
import 'dotenv/config';
import pg from 'pg';

/**
 * Prepares the e2e database (docker compose `postgres-test`, port 5433):
 * applies migrations, clears user data and seeds the catalog.
 * Refuses to run against any database whose name does not end in `_test`.
 */
export default async function setup() {
  const url =
    process.env.DATABASE_URL_TEST ?? 'postgresql://postgres:postgres@localhost:5433/treino_test';
  const dbName = new URL(url).pathname.slice(1);
  if (!dbName.endsWith('_test')) {
    throw new Error(`Refusing to run e2e tests against "${dbName}" (name must end in _test)`);
  }
  const env = { ...process.env, DATABASE_URL: url, SEED_USER_EMAIL: '', SEED_USER_PASSWORD: '' };
  execSync('pnpm exec prisma migrate deploy', { stdio: 'inherit', env });

  const client = new pg.Client({ connectionString: url });
  await client.connect();
  await client.query(
    'TRUNCATE "SetLog", "ExerciseLog", "WorkoutSession", "WorkoutSkip", "UserProgram", "RefreshToken", "User" CASCADE',
  );
  await client.end();

  execSync('pnpm exec prisma db seed', { stdio: 'inherit', env });
}
