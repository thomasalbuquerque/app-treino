import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// Managed Postgres (Fly Developer plan) pauses when idle and takes ~8-15s to wake;
// give the migration engine more than its 5s default to connect.
function withConnectTimeout(url: string): string {
  if (url.includes('connect_timeout=')) return url;
  return `${url}${url.includes('?') ? '&' : '?'}connect_timeout=30`;
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // `prisma generate` does not need a real database URL.
    url: withConnectTimeout(
      process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5432/treino',
    ),
  },
});
