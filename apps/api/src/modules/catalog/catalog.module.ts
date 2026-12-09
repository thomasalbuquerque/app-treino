import { Module } from '@nestjs/common';
import { CATALOG_REPOSITORY } from './domain/catalog.js';
import { ListExercises, ListPlans } from './application/use-cases.js';
import { PrismaCatalogRepository } from './infrastructure/prisma-catalog.repository.js';
import { CatalogController } from './presentation/catalog.controller.js';

@Module({
  controllers: [CatalogController],
  providers: [
    { provide: CATALOG_REPOSITORY, useClass: PrismaCatalogRepository },
    ListPlans,
    ListExercises,
  ],
})
export class CatalogModule {}
