import { Inject, Injectable } from '@nestjs/common';
import {
  TRANSACTION_RUNNER,
  type TransactionRunner,
} from '../../../../shared/application/index.js';
import { NotFoundError } from '../../../../shared/domain/index.js';
import { WORKOUT_SESSION_REPOSITORY, type WorkoutSessionRepository } from '../../domain/index.js';

/** Rule 5: discarding never touches the program pointer. Idempotent. */
@Injectable()
export class DiscardSession {
  constructor(
    @Inject(WORKOUT_SESSION_REPOSITORY) private readonly sessions: WorkoutSessionRepository,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
  ) {}

  execute(userId: string, sessionId: string): Promise<void> {
    return this.tx.run(async () => {
      const session = await this.sessions.findById(sessionId);
      if (!session || session.userId !== userId) throw new NotFoundError('Treino');
      const { alreadyDiscarded } = session.discard();
      if (!alreadyDiscarded) await this.sessions.save(session);
    });
  }
}
