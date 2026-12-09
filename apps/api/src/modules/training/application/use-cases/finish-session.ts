import { Inject, Injectable } from '@nestjs/common';
import type { SessionDto } from '@treino/contracts';
import {
  TRANSACTION_RUNNER,
  type TransactionRunner,
} from '../../../../shared/application/index.js';
import { NotFoundError } from '../../../../shared/domain/index.js';
import {
  USER_PROGRAM_REPOSITORY,
  WORKOUT_SESSION_REPOSITORY,
  type UserProgramRepository,
  type WorkoutSessionRepository,
} from '../../domain/index.js';
import { ProgramProvisioner } from '../program-provisioner.js';
import { PLAN_CATALOG, type PlanCatalog } from '../ports.js';
import { SessionViewBuilder } from '../session-view.builder.js';

/** Rules 3, 7, 15, 16. Idempotent. */
@Injectable()
export class FinishSession {
  constructor(
    private readonly provisioner: ProgramProvisioner,
    @Inject(PLAN_CATALOG) private readonly catalog: PlanCatalog,
    @Inject(WORKOUT_SESSION_REPOSITORY) private readonly sessions: WorkoutSessionRepository,
    @Inject(USER_PROGRAM_REPOSITORY) private readonly programs: UserProgramRepository,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
    private readonly views: SessionViewBuilder,
  ) {}

  async execute(userId: string, sessionId: string, finishedAt: Date): Promise<SessionDto> {
    const session = await this.tx.run(async () => {
      const session = await this.sessions.findById(sessionId);
      if (!session || session.userId !== userId) throw new NotFoundError('Treino');
      const { alreadyFinished } = session.finish(finishedAt);
      if (alreadyFinished) return session;
      await this.sessions.save(session);

      const program = await this.provisioner.ensure(userId);
      if (program.activePlanId === session.planId) {
        const [plan, template] = await Promise.all([
          this.catalog.findPlanById(session.planId),
          this.catalog.findTemplateById(session.workoutTemplateId),
        ]);
        // A workout retired from the plan (seed change) no longer moves the pointer.
        if (plan && template && plan.workouts.some((w) => w.templateId === template.id)) {
          program.registerFinishedWorkout(session.planId, template.position, plan);
          await this.programs.save(program);
        }
      }
      return session;
    });
    return this.views.build(session);
  }
}
