import { Inject, Injectable } from '@nestjs/common';
import type { SessionDto, StartSessionRequest } from '@treino/contracts';
import {
  TRANSACTION_RUNNER,
  type TransactionRunner,
} from '../../../../shared/application/index.js';
import { NotFoundError } from '../../../../shared/domain/index.js';
import {
  WORKOUT_SESSION_REPOSITORY,
  WorkoutSession,
  type WorkoutSessionRepository,
} from '../../domain/index.js';
import { PLAN_CATALOG, type PlanCatalog } from '../ports.js';
import { SessionViewBuilder } from '../session-view.builder.js';

/** Rules 11–13. Idempotent on the client-generated session id. */
@Injectable()
export class StartSession {
  constructor(
    @Inject(PLAN_CATALOG) private readonly catalog: PlanCatalog,
    @Inject(WORKOUT_SESSION_REPOSITORY) private readonly sessions: WorkoutSessionRepository,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
    private readonly views: SessionViewBuilder,
  ) {}

  async execute(userId: string, input: StartSessionRequest): Promise<SessionDto> {
    const session = await this.tx.run(async () => {
      const existing = await this.sessions.findById(input.id);
      if (existing) {
        if (existing.userId !== userId) throw new NotFoundError('Treino');
        return existing;
      }
      const template = await this.catalog.findTemplateById(input.workoutTemplateId);
      if (!template) throw new NotFoundError('Treino');
      const inProgress = await this.sessions.findInProgressByUser(userId);
      const created = WorkoutSession.start({
        id: input.id,
        userId,
        template,
        startedAt: new Date(input.startedAt),
        exerciseLogIds: input.exerciseLogIds,
        hasOtherSessionInProgress: inProgress !== null,
      });
      await this.sessions.save(created);
      return created;
    });
    return this.views.build(session);
  }
}
