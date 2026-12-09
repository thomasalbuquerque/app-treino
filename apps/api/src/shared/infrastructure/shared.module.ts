import { Global, Module } from '@nestjs/common';
import { CLOCK, TRANSACTION_RUNNER } from '../application/index.js';
import { APP_CONFIG, loadConfig } from './config.js';
import { PrismaService, PrismaTransactionRunner } from './prisma.service.js';
import { SystemClock } from './system-clock.js';

@Global()
@Module({
  providers: [
    { provide: APP_CONFIG, useFactory: () => loadConfig() },
    PrismaService,
    { provide: TRANSACTION_RUNNER, useClass: PrismaTransactionRunner },
    { provide: CLOCK, useClass: SystemClock },
  ],
  exports: [APP_CONFIG, PrismaService, TRANSACTION_RUNNER, CLOCK],
})
export class SharedModule {}
