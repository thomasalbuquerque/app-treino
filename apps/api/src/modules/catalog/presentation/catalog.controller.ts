import { Controller, Get } from '@nestjs/common';
import type { ExercisesResponse, PlansResponse } from '@treino/contracts';
import { ListExercises, ListPlans } from '../application/use-cases.js';

@Controller()
export class CatalogController {
  constructor(
    private readonly plans: ListPlans,
    private readonly exercises: ListExercises,
  ) {}

  @Get('plans')
  listPlans(): Promise<PlansResponse> {
    return this.plans.execute();
  }

  @Get('exercises')
  listExercises(): Promise<ExercisesResponse> {
    return this.exercises.execute();
  }
}
