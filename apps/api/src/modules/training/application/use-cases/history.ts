import { Inject, Injectable } from '@nestjs/common';
import type { ExerciseHistoryResponse, HistoryEntry, HistoryResponse } from '@treino/contracts';
import { localDate, NotFoundError, ValidationError } from '../../../../shared/domain/index.js';
import { bestSet } from '../../domain/index.js';
import {
  PLAN_CATALOG,
  TRAINING_QUERIES,
  USER_TIMEZONE_PROVIDER,
  type HistoryCursor,
  type PlanCatalog,
  type TrainingQueries,
  type UserTimezoneProvider,
} from '../ports.js';

export function encodeCursor(c: HistoryCursor): string {
  return Buffer.from(`${c.at.toISOString()}|${c.id}`).toString('base64url');
}

export function decodeCursor(raw: string): HistoryCursor {
  const [at, id] = Buffer.from(raw, 'base64url').toString('utf8').split('|');
  const date = at ? new Date(at) : null;
  if (!date || Number.isNaN(date.getTime()) || !id) throw new ValidationError('Cursor inválido');
  return { at: date, id };
}

@Injectable()
export class ListSessionHistory {
  constructor(
    @Inject(TRAINING_QUERIES) private readonly queries: TrainingQueries,
    @Inject(USER_TIMEZONE_PROVIDER) private readonly tz: UserTimezoneProvider,
  ) {}

  async execute(
    userId: string,
    input: { cursor?: string; limit: number },
  ): Promise<HistoryResponse> {
    const cursor = input.cursor ? decodeCursor(input.cursor) : null;
    const [rows, timezone] = await Promise.all([
      this.queries.listHistory(userId, cursor, input.limit + 1),
      this.tz.timezoneOf(userId),
    ]);
    const page = rows.slice(0, input.limit);
    const items: HistoryEntry[] = page.map((r) =>
      r.kind === 'session'
        ? {
            kind: 'session',
            id: r.id,
            workoutName: r.workoutName,
            startedAt: r.startedAt.toISOString(),
            finishedAt: r.finishedAt.toISOString(),
            durationSeconds: Math.max(
              0,
              Math.round((r.finishedAt.getTime() - r.startedAt.getTime()) / 1000),
            ),
            exercisesDone: r.exercisesDone,
            exerciseCount: r.exerciseCount,
            date: localDate(r.finishedAt, timezone),
          }
        : {
            kind: 'skip',
            id: r.id,
            workoutName: r.workoutName,
            skippedAt: r.skippedAt.toISOString(),
            date: localDate(r.skippedAt, timezone),
          },
    );
    const last = page.at(-1);
    const nextCursor =
      rows.length > input.limit && last
        ? encodeCursor({
            at: last.kind === 'session' ? last.finishedAt : last.skippedAt,
            id: last.id,
          })
        : null;
    return { items, nextCursor };
  }
}

@Injectable()
export class GetExerciseHistory {
  constructor(
    @Inject(PLAN_CATALOG) private readonly catalog: PlanCatalog,
    @Inject(TRAINING_QUERIES) private readonly queries: TrainingQueries,
    @Inject(USER_TIMEZONE_PROVIDER) private readonly tz: UserTimezoneProvider,
  ) {}

  async execute(userId: string, slug: string, limit: number): Promise<ExerciseHistoryResponse> {
    const exercise = await this.catalog.findExerciseBySlug(slug);
    if (!exercise) throw new NotFoundError('Exercício');
    const [rows, timezone] = await Promise.all([
      this.queries.exerciseHistory(userId, exercise.id, limit),
      this.tz.timezoneOf(userId),
    ]);
    return {
      exercise: {
        slug: exercise.slug,
        name: exercise.name,
        loadType: exercise.loadType,
        isUnilateral: exercise.isUnilateral,
      },
      entries: rows.map((r) => ({
        sessionId: r.sessionId,
        exerciseLogId: r.exerciseLogId,
        date: localDate(r.completedAt, timezone),
        completedAt: r.completedAt.toISOString(),
        workoutName: r.workoutName,
        sets: r.sets,
        bestSet: bestSet(r.sets, exercise.loadType),
      })),
    };
  }
}

/** Rule 17 as a standalone use case (the session view uses the same query). */
@Injectable()
export class GetLastPerformance {
  constructor(@Inject(TRAINING_QUERIES) private readonly queries: TrainingQueries) {}

  execute(userId: string, exerciseId: string, excludeSessionId: string | null) {
    return this.queries.findLastPerformance(userId, exerciseId, excludeSessionId);
  }
}
