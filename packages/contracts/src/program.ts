import { z } from 'zod';
import { WorkoutTemplateDto } from './catalog.js';
import { SplitCategory } from './enums.js';

export const WorkoutRef = z.object({ code: z.string(), name: z.string() });
export type WorkoutRef = z.infer<typeof WorkoutRef>;

export const PlanMode = z.enum(['SEQUENCE', 'AUTO']);
export type PlanMode = z.infer<typeof PlanMode>;

export const AutoCategoryStatus = z.object({
  category: SplitCategory,
  /** Last time any exercise of this category was done (null = never). */
  lastTrainedAt: z.string().nullable(),
  /** Calendar days since then in the user's timezone (0 = today). */
  daysAgo: z.number().int().nullable(),
  /** Trained today or yesterday: these muscles should rest. */
  resting: z.boolean(),
});
export type AutoCategoryStatus = z.infer<typeof AutoCategoryStatus>;

export const AutoOverview = z.object({
  recommended: SplitCategory,
  /** Every category trained today or yesterday: a rest day is a good idea. */
  allResting: z.boolean(),
  categories: z.array(AutoCategoryStatus),
  /** One generated workout per category (PUSH, PULL, LEGS). */
  workouts: z.array(WorkoutTemplateDto.extend({ category: SplitCategory })),
});
export type AutoOverview = z.infer<typeof AutoOverview>;
export type AutoWorkoutDto = AutoOverview['workouts'][number];

export const HomeResponse = z.object({
  mode: PlanMode,
  activePlan: z.object({ id: z.string(), code: z.string(), name: z.string() }),
  nextWorkout: z.object({
    templateId: z.string(),
    code: z.string(),
    name: z.string(),
    position: z.number().int(),
    exerciseCount: z.number().int(),
    estimatedMinutes: z.number().int(),
  }),
  calendarWorkoutToday: WorkoutRef.nullable(),
  isCalendarRestDay: z.boolean(),
  completedToday: z
    .object({ sessionId: z.string(), workoutName: z.string(), finishedAt: z.string() })
    .nullable(),
  inProgressSession: z
    .object({
      id: z.string(),
      workoutName: z.string(),
      startedAt: z.string(),
      doneCount: z.number().int(),
      totalCount: z.number().int(),
    })
    .nullable(),
  lastSession: z
    .object({ id: z.string(), workoutName: z.string(), finishedAt: z.string() })
    .nullable(),
  sequence: z.array(
    z.object({
      templateId: z.string(),
      code: z.string(),
      name: z.string(),
      position: z.number().int(),
      isNext: z.boolean(),
    }),
  ),
  /** Only in AUTO mode. */
  auto: AutoOverview.nullable(),
});
export type HomeResponse = z.infer<typeof HomeResponse>;

export const SwitchPlanRequest = z.object({
  planCode: z.string().min(1),
  startPosition: z.number().int().min(0).optional(),
});
export type SwitchPlanRequest = z.infer<typeof SwitchPlanRequest>;

export const SkipWorkoutRequest = z.object({ id: z.uuid().optional() });
export type SkipWorkoutRequest = z.infer<typeof SkipWorkoutRequest>;
