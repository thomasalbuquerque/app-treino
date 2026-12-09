import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { CatalogModule } from './modules/catalog/catalog.module.js';
import { IdentityModule } from './modules/identity/identity.module.js';
import { TrainingModule } from './modules/training/training.module.js';
import { SharedModule } from './shared/infrastructure/shared.module.js';
import { DomainExceptionFilter } from './shared/presentation/domain-exception.filter.js';
import { HealthController } from './shared/presentation/health.controller.js';

@Module({
  imports: [
    SharedModule,
    ThrottlerModule.forRoot({ throttlers: [{ name: 'default', ttl: 60_000, limit: 300 }] }),
    IdentityModule,
    CatalogModule,
    TrainingModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_FILTER, useClass: DomainExceptionFilter },
  ],
})
export class AppModule {}
