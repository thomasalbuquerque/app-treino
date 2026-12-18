import type { LoadType, TargetType } from '@treino/contracts';
import type { MovementPattern, PlanSequence, TemplateSnapshot } from '../domain/index.js';
import type { LastPerformance, PerformanceSet } from '../domain/services/performance.js';

export const DEFAULT_PLAN_CODE = 'PLAN_4X';

export interface ExerciseInfo {
  id: string;
  slug: string;
  name: string;
  muscleGroup: string;
  loadType: LoadType;
  isUnilateral: boolean;
  imagePath: string;
  cue: string;
}

/** An exercise the Auto mode can recommend, with its default prescription. */
export interface AutoExerciseInfo extends ExerciseInfo {
  defaultRestSeconds: number;
  pattern: MovementPattern;
  sets: number;
  targetType: TargetType;
  targetMin: number | null;
  targetMax: number | null;
}

/** Training's anti-corruption port into the catalog context. */
export interface PlanCatalog {
  findPlanById(id: string): Promise<PlanSequence | null>;
  findPlanByCode(code: string): Promise<PlanSequence | null>;
  findTemplateById(id: string): Promise<TemplateSnapshot | null>;
  findExercisesByIds(ids: string[]): Promise<ExerciseInfo[]>;
  findExerciseBySlug(slug: string): Promise<ExerciseInfo | null>;
  /** Exercises with a movement pattern and Auto prescription, in a stable catalog order. */
  listAutoExercises(): Promise<AutoExerciseInfo[]>;
  /** exerciseCount and estimatedMinutes per template */
  templateStats(templateId: string): Promise<{ exerciseCount: number; estimatedMinutes: number }>;
}
export const PLAN_CATALOG = Symbol('PlanCatalog');

export interface UserTimezoneProvider {
  timezoneOf(userId: string): Promise<string>;
}
export const USER_TIMEZONE_PROVIDER = Symbol('UserTimezoneProvider');

export interface HistorySessionRow {
  kind: 'session';
  id: string;
  workoutName: string;
  startedAt: Date;
  finishedAt: Date;
  exercisesDone: number;
  exerciseCount: number;
}
export interface HistorySkipRow {
  kind: 'skip';
  id: string;
  workoutName: string;
  skippedAt: Date;
}
export type HistoryRow = HistorySessionRow | HistorySkipRow;

export interface HistoryCursor {
  at: Date;
  id: string;
}

export interface ExerciseHistoryRow {
  sessionId: string;
  exerciseLogId: string;
  completedAt: Date;
  workoutName: string;
  sets: PerformanceSet[];
}

/** Read-side queries (history, last performance). */
export interface TrainingQueries {
  findLastPerformance(
    userId: string,
    exerciseId: string,
    excludeSessionId: string | null,
  ): Promise<LastPerformance | null>;
  /** COMPLETED sessions and skips, newest first, strictly before `cursor`. */
  listHistory(userId: string, cursor: HistoryCursor | null, limit: number): Promise<HistoryRow[]>;
  exerciseHistory(userId: string, exerciseId: string, limit: number): Promise<ExerciseHistoryRow[]>;
  /** Last completedAt of each exercise done in a COMPLETED session (with a completed set). */
  lastDoneAtByExercise(userId: string): Promise<Map<string, Date>>;
}
export const TRAINING_QUERIES = Symbol('TrainingQueries');
