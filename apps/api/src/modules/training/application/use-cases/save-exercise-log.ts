import { Inject, Injectable } from '@nestjs/common';
import type { SaveExerciseLogRequest, SaveExerciseLogResponse } from '@treino/contracts';
import {
  CLOCK,
  TRANSACTION_RUNNER,
  type Clock,
  type TransactionRunner,
} from '../../../../shared/application/index.js';
import { NotFoundError } from '../../../../shared/domain/index.js';
import { WORKOUT_SESSION_REPOSITORY, type WorkoutSessionRepository } from '../../domain/index.js';

/** Rule 14. Idempotent upsert of a whole exercise log. */
@Injectable()
export class SaveExerciseLog {
  constructor(
    @Inject(WORKOUT_SESSION_REPOSITORY) private readonly sessions: WorkoutSessionRepository,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  execute(
    userId: string,
    sessionId: string,
    exerciseLogId: string,
    input: SaveExerciseLogRequest,
  ): Promise<SaveExerciseLogResponse> {
    return this.tx.run(async () => {
      const session = await this.sessions.findById(sessionId);
      if (!session || session.userId !== userId) throw new NotFoundError('Treino');
      if (!session.findLog(exerciseLogId)) throw new NotFoundError('Exercício');
      const log = session.saveExerciseLog(
        exerciseLogId,
        {
          status: input.status,
          notes: input.notes ?? null,
          sets: input.sets.map((s) => ({
            setNumber: s.setNumber,
            loadKg: s.loadKg ?? null,
            reps: s.reps ?? null,
            durationSeconds: s.durationSeconds ?? null,
            completed: s.completed,
          })),
        },
        this.clock.now(),
      );
      await this.sessions.saveExerciseLog(session, exerciseLogId);
      return {
        exerciseLogId: log.id,
        status: log.status,
        completedAt: log.completedAt?.toISOString() ?? null,
      };
    });
  }
}
