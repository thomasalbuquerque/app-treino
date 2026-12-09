import { Inject, Injectable } from '@nestjs/common';
import type { HomeResponse } from '@treino/contracts';
import { CLOCK, type Clock } from '../../../../shared/application/index.js';
import { isSameLocalDay } from '../../../../shared/domain/index.js';
import {
  calendarWorkoutFor,
  WORKOUT_SESSION_REPOSITORY,
  type WorkoutSessionRepository,
} from '../../domain/index.js';
import { ProgramProvisioner } from '../program-provisioner.js';
import {
  PLAN_CATALOG,
  USER_TIMEZONE_PROVIDER,
  type PlanCatalog,
  type UserTimezoneProvider,
} from '../ports.js';

/** Rules 2, 8, 9, 10: everything the home screen needs. */
@Injectable()
export class GetHomeOverview {
  constructor(
    private readonly provisioner: ProgramProvisioner,
    @Inject(PLAN_CATALOG) private readonly catalog: PlanCatalog,
    @Inject(WORKOUT_SESSION_REPOSITORY) private readonly sessions: WorkoutSessionRepository,
    @Inject(USER_TIMEZONE_PROVIDER) private readonly tz: UserTimezoneProvider,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async execute(userId: string): Promise<HomeResponse> {
    const now = this.clock.now();
    const program = await this.provisioner.ensure(userId);
    const [plan, timezone, inProgress, latest] = await Promise.all([
      this.catalog.findPlanById(program.activePlanId),
      this.tz.timezoneOf(userId),
      this.sessions.findInProgressByUser(userId),
      this.sessions.findLatestCompletedByUser(userId),
    ]);
    if (!plan) throw new Error('Active plan not found');

    const next = program.nextWorkout(plan);
    const stats = await this.catalog.templateStats(next.templateId);
    const calendar = calendarWorkoutFor(plan, now, timezone);
    const completedToday =
      latest?.finishedAt && isSameLocalDay(latest.finishedAt, now, timezone) ? latest : null;

    return {
      activePlan: { code: plan.code, name: plan.name },
      nextWorkout: {
        templateId: next.templateId,
        code: next.code,
        name: next.name,
        position: next.position,
        exerciseCount: stats.exerciseCount,
        estimatedMinutes: stats.estimatedMinutes,
      },
      calendarWorkoutToday: calendar ? { code: calendar.code, name: calendar.name } : null,
      isCalendarRestDay: calendar === null,
      completedToday: completedToday
        ? {
            sessionId: completedToday.id,
            workoutName: completedToday.workoutName,
            finishedAt: completedToday.finishedAt!.toISOString(),
          }
        : null,
      inProgressSession: inProgress
        ? {
            id: inProgress.id,
            workoutName: inProgress.workoutName,
            startedAt: inProgress.startedAt.toISOString(),
            doneCount: inProgress.progress().done,
            totalCount: inProgress.progress().total,
          }
        : null,
      lastSession: latest
        ? {
            id: latest.id,
            workoutName: latest.workoutName,
            finishedAt: latest.finishedAt!.toISOString(),
          }
        : null,
      sequence: plan.workouts.map((w) => ({
        templateId: w.templateId,
        code: w.code,
        name: w.name,
        position: w.position,
        isNext: w.position === next.position,
      })),
    };
  }
}
