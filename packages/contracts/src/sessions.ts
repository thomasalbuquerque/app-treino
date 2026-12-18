import { z } from 'zod';
import {
  ExerciseLogStatus,
  LoadType,
  ProgressionHint,
  SessionStatus,
  TargetType,
} from './enums.js';
import { TargetDto } from './catalog.js';
import { IsoDateTime } from './common.js';

/** kg, >= 0, at most 2 decimal places */
export const LoadKg = z
  .number()
  .min(0)
  .max(9999)
  .refine((v) => Math.abs(Math.round(v * 100) - v * 100) < 1e-6, 'No máximo 2 casas decimais');

export const SetInput = z.object({
  setNumber: z.number().int().min(1).max(50),
  loadKg: LoadKg.nullable().optional(),
  reps: z.number().int().min(0).max(1000).nullable().optional(),
  durationSeconds: z.number().int().min(0).max(36000).nullable().optional(),
  completed: z.boolean(),
});
export type SetInput = z.infer<typeof SetInput>;

export const StartSessionRequest = z.object({
  id: z.uuid(),
  workoutTemplateId: z.uuid(),
  startedAt: IsoDateTime,
  /** Client-generated ids for each exercise log, in template item order. */
  exerciseLogIds: z.array(z.uuid()).max(50).optional(),
  /**
   * Exercises of the session, in order. Required for Auto workouts (their template has no
   * fixed items); ignored for fixed templates, whose items are authoritative.
   */
  items: z
    .array(
      z.object({
        exerciseId: z.uuid(),
        sets: z.number().int().min(1).max(20),
        targetType: TargetType,
        targetMin: z.number().int().min(0).max(36000).nullable(),
        targetMax: z.number().int().min(0).max(36000).nullable(),
        restSeconds: z.number().int().min(0).max(3600),
      }),
    )
    .max(50)
    .optional(),
});
export type StartSessionRequest = z.infer<typeof StartSessionRequest>;

export const SaveExerciseLogRequest = z.object({
  status: ExerciseLogStatus,
  notes: z.string().max(1000).nullable().optional(),
  sets: z.array(SetInput).max(50),
});
export type SaveExerciseLogRequest = z.infer<typeof SaveExerciseLogRequest>;

export const FinishSessionRequest = z.object({ finishedAt: IsoDateTime });
export type FinishSessionRequest = z.infer<typeof FinishSessionRequest>;

export const SaveExerciseLogResponse = z.object({
  exerciseLogId: z.string(),
  status: ExerciseLogStatus,
  completedAt: z.string().nullable(),
});
export type SaveExerciseLogResponse = z.infer<typeof SaveExerciseLogResponse>;

export const SetDto = z.object({
  setNumber: z.number().int(),
  loadKg: z.number().nullable(),
  reps: z.number().int().nullable(),
  durationSeconds: z.number().int().nullable(),
  completed: z.boolean(),
});
export type SetDto = z.infer<typeof SetDto>;

export const PerformanceSetDto = z.object({
  setNumber: z.number().int(),
  loadKg: z.number().nullable(),
  reps: z.number().int().nullable(),
  durationSeconds: z.number().int().nullable(),
});
export type PerformanceSetDto = z.infer<typeof PerformanceSetDto>;

export const LastPerformanceDto = z.object({
  /** YYYY-MM-DD in the user's timezone */
  date: z.string(),
  completedAt: z.string(),
  sets: z.array(PerformanceSetDto),
});
export type LastPerformanceDto = z.infer<typeof LastPerformanceDto>;

export const SessionItemDto = z.object({
  exerciseLogId: z.string(),
  position: z.number().int(),
  status: ExerciseLogStatus,
  notes: z.string().nullable(),
  completedAt: z.string().nullable(),
  exercise: z.object({
    id: z.string(),
    slug: z.string(),
    name: z.string(),
    muscleGroup: z.string(),
    loadType: LoadType,
    isUnilateral: z.boolean(),
    imagePath: z.string(),
    cue: z.string(),
  }),
  target: TargetDto,
  sets: z.array(SetDto),
  lastPerformance: LastPerformanceDto.nullable(),
  progressionHint: ProgressionHint.nullable(),
});
export type SessionItemDto = z.infer<typeof SessionItemDto>;

export const SessionDto = z.object({
  id: z.string(),
  planId: z.string(),
  workoutTemplateId: z.string(),
  workoutName: z.string(),
  status: SessionStatus,
  startedAt: z.string(),
  finishedAt: z.string().nullable(),
  items: z.array(SessionItemDto),
});
export type SessionDto = z.infer<typeof SessionDto>;

export const HistoryEntry = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('session'),
    id: z.string(),
    workoutName: z.string(),
    startedAt: z.string(),
    finishedAt: z.string(),
    durationSeconds: z.number().int(),
    exercisesDone: z.number().int(),
    exerciseCount: z.number().int(),
    date: z.string(),
  }),
  z.object({
    kind: z.literal('skip'),
    id: z.string(),
    workoutName: z.string(),
    skippedAt: z.string(),
    date: z.string(),
  }),
]);
export type HistoryEntry = z.infer<typeof HistoryEntry>;

export const HistoryQuery = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type HistoryQuery = z.infer<typeof HistoryQuery>;

export const HistoryResponse = z.object({
  items: z.array(HistoryEntry),
  nextCursor: z.string().nullable(),
});
export type HistoryResponse = z.infer<typeof HistoryResponse>;

export const ExerciseHistoryQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const ExerciseHistoryEntry = z.object({
  sessionId: z.string(),
  exerciseLogId: z.string(),
  date: z.string(),
  completedAt: z.string(),
  workoutName: z.string(),
  sets: z.array(PerformanceSetDto),
  bestSet: PerformanceSetDto.nullable(),
});
export type ExerciseHistoryEntry = z.infer<typeof ExerciseHistoryEntry>;

export const ExerciseHistoryResponse = z.object({
  exercise: z.object({
    slug: z.string(),
    name: z.string(),
    loadType: LoadType,
    isUnilateral: z.boolean(),
  }),
  entries: z.array(ExerciseHistoryEntry),
});
export type ExerciseHistoryResponse = z.infer<typeof ExerciseHistoryResponse>;
