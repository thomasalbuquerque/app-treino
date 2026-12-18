import { Inject, Injectable } from '@nestjs/common';
import {
  AUTO_PLAN_CODE,
  estimateMinutes,
  type ExercisesResponse,
  type PlansResponse,
} from '@treino/contracts';
import { CATALOG_REPOSITORY, type CatalogRepository } from '../domain/catalog.js';

@Injectable()
export class ListPlans {
  constructor(@Inject(CATALOG_REPOSITORY) private readonly catalog: CatalogRepository) {}

  async execute(): Promise<PlansResponse> {
    const plans = await this.catalog.listPlans();
    return {
      plans: plans.map((p) => ({
        id: p.id,
        code: p.code,
        name: p.name,
        isAuto: p.code === AUTO_PLAN_CODE,
        workouts: p.workouts.map((w) => ({
          id: w.id,
          code: w.code,
          name: w.name,
          position: w.position,
          suggestedWeekday: w.suggestedWeekday,
          estimatedMinutes: estimateMinutes(w.items),
          items: w.items.map((i) => ({
            id: i.id,
            position: i.position,
            exercise: i.exercise,
            target: {
              sets: i.sets,
              type: i.targetType,
              min: i.targetMin,
              max: i.targetMax,
              restSeconds: i.restSeconds,
            },
          })),
        })),
      })),
    };
  }
}

@Injectable()
export class ListExercises {
  constructor(@Inject(CATALOG_REPOSITORY) private readonly catalog: CatalogRepository) {}

  async execute(): Promise<ExercisesResponse> {
    return { exercises: await this.catalog.listExercises() };
  }
}
