import { AsyncLocalStorage } from 'node:async_hooks';
import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Prisma } from '../../generated/prisma/client.js';
import type { TransactionRunner } from '../application/index.js';
import { APP_CONFIG, type AppConfig } from './config.js';

export type Db = PrismaClient | Prisma.TransactionClient;

/**
 * Wraps PrismaClient. `db` returns the ambient transaction client when called inside
 * `PrismaTransactionRunner.run`, so repositories join the unit of work transparently.
 */
@Injectable()
export class PrismaService implements OnModuleDestroy {
  readonly client: PrismaClient;
  readonly als = new AsyncLocalStorage<Prisma.TransactionClient>();

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    this.client = new PrismaClient({
      adapter: new PrismaPg({ connectionString: config.databaseUrl }),
    });
  }

  get db(): Db {
    return this.als.getStore() ?? this.client;
  }

  async onModuleDestroy() {
    await this.client.$disconnect();
  }
}

@Injectable()
export class PrismaTransactionRunner implements TransactionRunner {
  constructor(private readonly prisma: PrismaService) {}

  run<T>(fn: () => Promise<T>): Promise<T> {
    if (this.prisma.als.getStore()) return fn(); // already inside a transaction
    return this.prisma.client.$transaction((tx) => this.prisma.als.run(tx, fn), {
      timeout: 15_000,
    });
  }
}

/** True if the error is a unique-constraint violation (optionally on a given target). */
export function isUniqueViolation(err: unknown, target?: string): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; meta?: Record<string, unknown>; message?: string };
  if (e.code !== 'P2002') return false;
  if (!target) return true;
  return JSON.stringify(e.meta ?? {}).includes(target) || (e.message ?? '').includes(target);
}
