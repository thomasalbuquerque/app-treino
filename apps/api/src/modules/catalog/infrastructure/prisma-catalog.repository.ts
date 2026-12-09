import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../shared/infrastructure/prisma.service.js';
import type { CatalogRepository } from '../domain/catalog.js';

@Injectable()
export class PrismaCatalogRepository implements CatalogRepository {
  constructor(private readonly prisma: PrismaService) {}

  listPlans() {
    return this.prisma.db.workoutPlan.findMany({
      orderBy: { code: 'asc' },
      include: {
        workouts: {
          where: { retiredAt: null },
          orderBy: { position: 'asc' },
          include: { items: { orderBy: { position: 'asc' }, include: { exercise: true } } },
        },
      },
    });
  }

  listExercises() {
    return this.prisma.db.exercise.findMany({ orderBy: [{ muscleGroup: 'asc' }, { name: 'asc' }] });
  }
}
