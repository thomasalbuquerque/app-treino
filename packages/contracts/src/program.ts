import { z } from 'zod';

export const WorkoutRef = z.object({ code: z.string(), name: z.string() });
export type WorkoutRef = z.infer<typeof WorkoutRef>;

export const HomeResponse = z.object({
  activePlan: z.object({ code: z.string(), name: z.string() }),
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
});
export type HomeResponse = z.infer<typeof HomeResponse>;

export const SwitchPlanRequest = z.object({
  planCode: z.string().min(1),
  startPosition: z.number().int().min(0).optional(),
});
export type SwitchPlanRequest = z.infer<typeof SwitchPlanRequest>;

export const SkipWorkoutRequest = z.object({ id: z.uuid().optional() });
export type SkipWorkoutRequest = z.infer<typeof SkipWorkoutRequest>;
