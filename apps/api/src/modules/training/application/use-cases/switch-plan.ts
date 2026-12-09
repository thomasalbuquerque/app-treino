import { Inject, Injectable } from '@nestjs/common';
import { CLOCK, type Clock } from '../../../../shared/application/index.js';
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

/** Rule 6. */
@Injectable()
export class SwitchPlan {
  constructor(
    private readonly provisioner: ProgramProvisioner,
    @Inject(PLAN_CATALOG) private readonly catalog: PlanCatalog,
    @Inject(USER_PROGRAM_REPOSITORY) private readonly programs: UserProgramRepository,
    @Inject(WORKOUT_SESSION_REPOSITORY) private readonly sessions: WorkoutSessionRepository,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async execute(userId: string, input: { planCode: string; startPosition?: number }) {
    const plan = await this.catalog.findPlanByCode(input.planCode);
    if (!plan) throw new NotFoundError('Plano');
    await this.tx.run(async () => {
      const program = await this.provisioner.ensure(userId);
      const inProgress = await this.sessions.findInProgressByUser(userId);
      program.switchPlan(plan, {
        startPosition: input.startPosition,
        hasSessionInProgress: inProgress !== null,
        now: this.clock.now(),
      });
      await this.programs.save(program);
    });
  }
}
