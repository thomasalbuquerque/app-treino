import { z } from 'zod';
import { LoadType, TargetType } from './enums.js';

/** Plan whose workout is recommended every day from the training history. */
export const AUTO_PLAN_CODE = 'PLAN_AUTO';

export const ExerciseDto = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  muscleGroup: z.string(),
  loadType: LoadType,
  isUnilateral: z.boolean(),
  defaultRestSeconds: z.number().int(),
  cue: z.string(),
  imagePath: z.string(),
});
export type ExerciseDto = z.infer<typeof ExerciseDto>;

export const TargetDto = z.object({
  sets: z.number().int(),
  type: TargetType,
  min: z.number().int().nullable(),
  max: z.number().int().nullable(),
  restSeconds: z.number().int(),
});
export type TargetDto = z.infer<typeof TargetDto>;

export const WorkoutTemplateItemDto = z.object({
  id: z.string(),
  position: z.number().int(),
  exercise: ExerciseDto,
  target: TargetDto,
});
export type WorkoutTemplateItemDto = z.infer<typeof WorkoutTemplateItemDto>;

export const WorkoutTemplateDto = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  position: z.number().int(),
  /** 1 = Monday … 7 = Sunday; 0 = no weekday (Auto mode). */
  suggestedWeekday: z.number().int().min(0).max(7),
  estimatedMinutes: z.number().int(),
  items: z.array(WorkoutTemplateItemDto),
});
export type WorkoutTemplateDto = z.infer<typeof WorkoutTemplateDto>;

export const WorkoutPlanDto = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  /** Auto mode: workouts are built from the history instead of fixed templates. */
  isAuto: z.boolean(),
  workouts: z.array(WorkoutTemplateDto),
});
export type WorkoutPlanDto = z.infer<typeof WorkoutPlanDto>;

export const PlansResponse = z.object({ plans: z.array(WorkoutPlanDto) });
export type PlansResponse = z.infer<typeof PlansResponse>;

export const ExercisesResponse = z.object({ exercises: z.array(ExerciseDto) });
export type ExercisesResponse = z.infer<typeof ExercisesResponse>;
