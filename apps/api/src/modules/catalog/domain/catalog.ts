import type { LoadType, TargetType } from '@treino/contracts';

/** Read-only catalog model (Exercise, WorkoutPlan → WorkoutTemplate → WorkoutTemplateItem). */
export interface Exercise {
  id: string;
  slug: string;
  name: string;
  muscleGroup: string;
  loadType: LoadType;
  isUnilateral: boolean;
  defaultRestSeconds: number;
  cue: string;
  imagePath: string;
}

export interface WorkoutTemplateItem {
  id: string;
  position: number;
  exercise: Exercise;
  sets: number;
  targetType: TargetType;
  targetMin: number | null;
  targetMax: number | null;
  restSeconds: number;
}

export interface WorkoutTemplate {
  id: string;
  code: string;
  name: string;
  position: number;
  suggestedWeekday: number;
  items: WorkoutTemplateItem[];
}

export interface WorkoutPlan {
  id: string;
  code: string;
  name: string;
  workouts: WorkoutTemplate[];
}

export interface CatalogRepository {
  listPlans(): Promise<WorkoutPlan[]>;
  listExercises(): Promise<Exercise[]>;
}
export const CATALOG_REPOSITORY = Symbol('CatalogRepository');
