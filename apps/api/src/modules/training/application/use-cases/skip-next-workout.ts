import { Inject, Injectable } from '@nestjs/common';
import {
  CLOCK,
  TRANSACTION_RUNNER,
  type Clock,
  type TransactionRunner,
} from '../../../../shared/application/index.js';
import { UniqueId } from '../../../../shared/domain/index.js';
import {
  USER_PROGRAM_REPOSITORY,
  WORKOUT_SKIP_REPOSITORY,
  type UserProgramRepository,
  type WorkoutSkipRepository,
} from '../../domain/index.js';
import { ProgramProvisioner } from '../program-provisioner.js';
import { PLAN_CATALOG, type PlanCatalog } from '../ports.js';

/** Rule 4. Optional client id makes retries idempotent. */
@Injectable()
export class SkipNextWorkout {
  constructor(
    private readonly provisioner: ProgramProvisioner,
    @Inject(PLAN_CATALOG) private readonly catalog: PlanCatalog,
    @Inject(USER_PROGRAM_REPOSITORY) private readonly programs: UserProgramRepository,
    @Inject(WORKOUT_SKIP_REPOSITORY) private readonly skips: WorkoutSkipRepository,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async execute(userId: string, input: { id?: string } = {}): Promise<void> {
    const id = input.id ? UniqueId.assert(input.id) : UniqueId.generate();
    await this.tx.run(async () => {
      if (await this.skips.exists(id)) return;
      const program = await this.provisioner.ensure(userId);
      const plan = await this.catalog.findPlanById(program.activePlanId);
      if (!plan) throw new Error('Active plan not found');
      const skipped = program.skipNext(plan);
      await this.programs.save(program);
      await this.skips.add({
        id,
        userId,
        planId: plan.id,
        workoutTemplateId: skipped.templateId,
        skippedAt: this.clock.now(),
      });
    });
  }
}
