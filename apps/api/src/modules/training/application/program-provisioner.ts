import { Inject, Injectable } from '@nestjs/common';
import { CLOCK, type Clock } from '../../../shared/application/index.js';
import {
  UserProgram,
  USER_PROGRAM_REPOSITORY,
  type UserProgramRepository,
} from '../domain/index.js';
import { DEFAULT_PLAN_CODE, PLAN_CATALOG, type PlanCatalog } from './ports.js';

/** Rule 1: every user has exactly one program; created lazily on PLAN_4X, position 0. */
@Injectable()
export class ProgramProvisioner {
  constructor(
    @Inject(USER_PROGRAM_REPOSITORY) private readonly programs: UserProgramRepository,
    @Inject(PLAN_CATALOG) private readonly catalog: PlanCatalog,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async ensure(userId: string): Promise<UserProgram> {
    const existing = await this.programs.findByUserId(userId);
    if (existing) return existing;
    const plan = await this.catalog.findPlanByCode(DEFAULT_PLAN_CODE);
    if (!plan) throw new Error(`Default plan ${DEFAULT_PLAN_CODE} not seeded`);
    const program = UserProgram.startOn(userId, plan, this.clock.now());
    await this.programs.save(program);
    return program;
  }
}
