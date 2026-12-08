import type { UserProgram } from './user-program.aggregate.js';
import type { WorkoutSession } from './workout-session.aggregate.js';

export interface UserProgramRepository {
  findByUserId(userId: string): Promise<UserProgram | null>;
  save(program: UserProgram): Promise<void>;
}
export const USER_PROGRAM_REPOSITORY = Symbol('UserProgramRepository');

export interface WorkoutSessionRepository {
  findById(id: string): Promise<WorkoutSession | null>;
  findInProgressByUser(userId: string): Promise<WorkoutSession | null>;
  /** most recent COMPLETED session (by finishedAt) */
  findLatestCompletedByUser(userId: string): Promise<WorkoutSession | null>;
  /** Persists the session header and every exercise log (sets replaced). */
  save(session: WorkoutSession): Promise<void>;
  /** Persists only the session header and one log (sets replaced atomically). */
  saveExerciseLog(session: WorkoutSession, exerciseLogId: string): Promise<void>;
}
export const WORKOUT_SESSION_REPOSITORY = Symbol('WorkoutSessionRepository');

export interface WorkoutSkip {
  id: string;
  userId: string;
  planId: string;
  workoutTemplateId: string;
  skippedAt: Date;
}

export interface WorkoutSkipRepository {
  add(skip: WorkoutSkip): Promise<void>;
  exists(id: string): Promise<boolean>;
}
export const WORKOUT_SKIP_REPOSITORY = Symbol('WorkoutSkipRepository');
