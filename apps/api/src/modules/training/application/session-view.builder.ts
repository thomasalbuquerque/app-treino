import { Inject, Injectable } from '@nestjs/common';
import type { SessionDto, SessionItemDto } from '@treino/contracts';
import { localDate } from '../../../shared/domain/index.js';
import { adviseProgression, type WorkoutSession } from '../domain/index.js';
import {
  PLAN_CATALOG,
  TRAINING_QUERIES,
  USER_TIMEZONE_PROVIDER,
  type PlanCatalog,
  type TrainingQueries,
  type UserTimezoneProvider,
} from './ports.js';

/** Builds the session read model (items with exercise, last performance and hint). */
@Injectable()
export class SessionViewBuilder {
  constructor(
    @Inject(PLAN_CATALOG) private readonly catalog: PlanCatalog,
    @Inject(TRAINING_QUERIES) private readonly queries: TrainingQueries,
    @Inject(USER_TIMEZONE_PROVIDER) private readonly tz: UserTimezoneProvider,
  ) {}

  async build(session: WorkoutSession): Promise<SessionDto> {
    const logs = session.exerciseLogs;
    const [exercises, timezone] = await Promise.all([
      this.catalog.findExercisesByIds([...new Set(logs.map((l) => l.exerciseId))]),
      this.tz.timezoneOf(session.userId),
    ]);
    const byId = new Map(exercises.map((e) => [e.id, e]));

    const items: SessionItemDto[] = await Promise.all(
      logs.map(async (log) => {
        const exercise = byId.get(log.exerciseId);
        if (!exercise) throw new Error(`Exercise ${log.exerciseId} missing from catalog`);
        const last = await this.queries.findLastPerformance(
          session.userId,
          log.exerciseId,
          session.id,
        );
        const target = log.target.toJSON();
        return {
          exerciseLogId: log.id,
          position: log.position,
          status: log.status,
          notes: log.notes,
          completedAt: log.completedAt?.toISOString() ?? null,
          exercise: {
            id: exercise.id,
            slug: exercise.slug,
            name: exercise.name,
            muscleGroup: exercise.muscleGroup,
            loadType: exercise.loadType,
            isUnilateral: exercise.isUnilateral,
            imagePath: exercise.imagePath,
            cue: exercise.cue,
          },
          target: {
            sets: target.sets,
            type: target.type,
            min: target.min,
            max: target.max,
            restSeconds: target.restSeconds,
          },
          sets: log.sets.map((s) => s.toProps()),
          lastPerformance: last
            ? {
                date: localDate(last.completedAt, timezone),
                completedAt: last.completedAt.toISOString(),
                sets: last.sets,
              }
            : null,
          progressionHint: adviseProgression(target, last?.sets ?? null),
        };
      }),
    );

    return {
      id: session.id,
      planId: session.planId,
      workoutTemplateId: session.workoutTemplateId,
      workoutName: session.workoutName,
      status: session.status,
      startedAt: session.startedAt.toISOString(),
      finishedAt: session.finishedAt?.toISOString() ?? null,
      items,
    };
  }
}
