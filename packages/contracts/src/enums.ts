import { z } from 'zod';

export const LoadType = z.enum([
  'DUMBBELL_PAIR',
  'DUMBBELL_SINGLE',
  'CABLE',
  'ANKLE_WEIGHT',
  'BODYWEIGHT',
  'TIME',
]);
export type LoadType = z.infer<typeof LoadType>;

export const TargetType = z.enum(['REPS_RANGE', 'NEAR_FAILURE', 'TIME_RANGE']);
export type TargetType = z.infer<typeof TargetType>;

export const SessionStatus = z.enum(['IN_PROGRESS', 'COMPLETED', 'DISCARDED']);
export type SessionStatus = z.infer<typeof SessionStatus>;

export const ExerciseLogStatus = z.enum(['PENDING', 'DONE', 'SKIPPED']);
export type ExerciseLogStatus = z.infer<typeof ExerciseLogStatus>;

/** Push/Pull/Legs split used by the Auto mode. */
export const SplitCategory = z.enum(['PUSH', 'PULL', 'LEGS']);
export type SplitCategory = z.infer<typeof SplitCategory>;

export const SPLIT_LABELS: Record<SplitCategory, string> = {
  PUSH: 'Push',
  PULL: 'Pull',
  LEGS: 'Legs',
};

export const ProgressionHint = z.enum(['INCREASE_LOAD', 'INCREASE_TIME_OR_LOAD']);
export type ProgressionHint = z.infer<typeof ProgressionHint>;

export const ErrorCode = z.enum([
  'VALIDATION_ERROR',
  'UNAUTHENTICATED',
  'NOT_FOUND',
  'INVALID_CREDENTIALS',
  'SIGNUP_DISABLED',
  'EMAIL_ALREADY_REGISTERED',
  'SESSION_ALREADY_IN_PROGRESS',
  'CANNOT_SWITCH_PLAN_WITH_SESSION_IN_PROGRESS',
  'SESSION_NOT_WRITABLE',
  'CANNOT_FINISH_EMPTY_SESSION',
  'INVALID_FINISH_TIME',
  'TOO_MANY_REQUESTS',
  'INTERNAL_ERROR',
]);
export type ErrorCode = z.infer<typeof ErrorCode>;
