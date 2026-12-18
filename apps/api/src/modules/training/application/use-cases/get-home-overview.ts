import { Inject, Injectable } from '@nestjs/common';
import {
  estimateMinutes,
  SPLIT_LABELS,
  type AutoOverview,
  type AutoWorkoutDto,
  type HomeResponse,
} from '@treino/contracts';
import { CLOCK, type Clock } from '../../../../shared/application/index.js';
import { isSameLocalDay } from '../../../../shared/domain/index.js';
import {
  AUTO_TEMPLATE_CODES,
  calendarWorkoutFor,
  isAutoPlan,
  recommendAutoWorkout,
  SPLIT_ORDER,
  WORKOUT_SESSION_REPOSITORY,
  type PlanSequence,
  type WorkoutSessionRepository,
} from '../../domain/index.js';
import { ProgramProvisioner } from '../program-provisioner.js';
import {
  PLAN_CATALOG,
  TRAINING_QUERIES,
  USER_TIMEZONE_PROVIDER,
  type PlanCatalog,
  type TrainingQueries,
  type UserTimezoneProvider,
} from '../ports.js';

/** Rules 2, 8, 9, 10 (+ Auto mode): everything the home screen needs. */
@Injectable()
export class GetHomeOverview {
  constructor(
    private readonly provisioner: ProgramProvisioner,
    @Inject(PLAN_CATALOG) private readonly catalog: PlanCatalog,
    @Inject(WORKOUT_SESSION_REPOSITORY) private readonly sessions: WorkoutSessionRepository,
    @Inject(TRAINING_QUERIES) private readonly queries: TrainingQueries,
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

    const auto = isAutoPlan(plan) ? await this.autoOverview(userId, plan, now, timezone) : null;
    const next = auto
      ? plan.workouts.find((w) => w.code === AUTO_TEMPLATE_CODES[auto.recommended])!
      : program.nextWorkout(plan);
    const recommendedWorkout = auto?.workouts.find((w) => w.id === next.templateId);
    const stats = recommendedWorkout
      ? {
          exerciseCount: recommendedWorkout.items.length,
          estimatedMinutes: recommendedWorkout.estimatedMinutes,
        }
      : await this.catalog.templateStats(next.templateId);
    const calendar = auto ? null : calendarWorkoutFor(plan, now, timezone);
    const completedToday =
      latest?.finishedAt && isSameLocalDay(latest.finishedAt, now, timezone) ? latest : null;

    return {
      mode: auto ? 'AUTO' : 'SEQUENCE',
      activePlan: { id: plan.id, code: plan.code, name: plan.name },
      nextWorkout: {
        templateId: next.templateId,
        code: next.code,
        name: next.name,
        position: next.position,
        exerciseCount: stats.exerciseCount,
        estimatedMinutes: stats.estimatedMinutes,
      },
      calendarWorkoutToday: calendar ? { code: calendar.code, name: calendar.name } : null,
      isCalendarRestDay: !auto && calendar === null,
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
      auto,
    };
  }

  /** Auto mode: one generated workout per category and the recommended one for today. */
  private async autoOverview(
    userId: string,
    plan: PlanSequence,
    now: Date,
    timeZone: string,
  ): Promise<AutoOverview> {
    const [exercises, lastDoneAt] = await Promise.all([
      this.catalog.listAutoExercises(),
      this.queries.lastDoneAtByExercise(userId),
    ]);
    const byId = new Map(exercises.map((e) => [e.id, e]));
    const rec = recommendAutoWorkout({
      exercises: exercises.map((e) => ({
        exerciseId: e.id,
        pattern: e.pattern,
        sets: e.sets,
        targetType: e.targetType,
        targetMin: e.targetMin,
        targetMax: e.targetMax,
        restSeconds: e.defaultRestSeconds,
      })),
      lastDoneAt,
      now,
      timeZone,
    });

    const workouts = SPLIT_ORDER.map((category): AutoWorkoutDto => {
      const template = plan.workouts.find((w) => w.code === AUTO_TEMPLATE_CODES[category]);
      if (!template) throw new Error(`Auto plan is missing ${AUTO_TEMPLATE_CODES[category]}`);
      const items = rec.workouts[category].map((c, position) => {
        const {
          pattern: _p,
          sets: _s,
          targetType: _t,
          targetMin: _a,
          targetMax: _b,
          ...exercise
        } = byId.get(c.exerciseId)!;
        return {
          id: `${template.templateId}:${position}`,
          position,
          exercise,
          target: {
            sets: c.sets,
            type: c.targetType,
            min: c.targetMin,
            max: c.targetMax,
            restSeconds: c.restSeconds,
          },
        };
      });
      return {
        id: template.templateId,
        code: template.code,
        name: template.name || SPLIT_LABELS[category],
        position: template.position,
        suggestedWeekday: template.suggestedWeekday,
        estimatedMinutes: estimateMinutes(items.map((i) => i.target)),
        items,
        category,
      };
    });

    return {
      recommended: rec.recommended,
      allResting: rec.allResting,
      categories: rec.categories.map((c) => ({
        category: c.category,
        lastTrainedAt: c.lastTrainedAt?.toISOString() ?? null,
        daysAgo: c.daysAgo,
        resting: c.resting,
      })),
      workouts,
    };
  }
}
