import { estimateMinutes } from '@treino/contracts';
import type { Clock } from '../../../../shared/application/index.js';
import {
  selectLastPerformance,
  UserProgram,
  WorkoutSession,
  type PlanSequence,
  type TemplateSnapshot,
  type UserProgramRepository,
  type WorkoutSessionRepository,
  type WorkoutSkip,
  type WorkoutSkipRepository,
} from '../../domain/index.js';
import type {
  AutoExerciseInfo,
  ExerciseInfo,
  HistoryCursor,
  HistoryRow,
  PlanCatalog,
  TrainingQueries,
  UserTimezoneProvider,
} from '../ports.js';

export class FakeClock implements Clock {
  constructor(public current: Date) {}
  now() {
    return new Date(this.current);
  }
  set(iso: string) {
    this.current = new Date(iso);
  }
}

export class InMemoryUserProgramRepository implements UserProgramRepository {
  rows = new Map<string, ReturnType<UserProgram['toProps']>>();
  async findByUserId(userId: string) {
    const p = this.rows.get(userId);
    return p ? UserProgram.restore(p) : null;
  }
  async save(program: UserProgram) {
    this.rows.set(program.userId, program.toProps());
  }
}

export class InMemoryWorkoutSessionRepository implements WorkoutSessionRepository {
  rows = new Map<string, ReturnType<WorkoutSession['toProps']>>();
  private load(id: string) {
    const p = this.rows.get(id);
    return p ? WorkoutSession.restore(structuredClone(p)) : null;
  }
  async findById(id: string) {
    return this.load(id);
  }
  async findInProgressByUser(userId: string) {
    const p = [...this.rows.values()].find(
      (r) => r.userId === userId && r.status === 'IN_PROGRESS',
    );
    return p ? this.load(p.id) : null;
  }
  async findLatestCompletedByUser(userId: string) {
    const p = [...this.rows.values()]
      .filter((r) => r.userId === userId && r.status === 'COMPLETED')
      .sort((a, b) => b.finishedAt!.getTime() - a.finishedAt!.getTime())[0];
    return p ? this.load(p.id) : null;
  }
  async save(session: WorkoutSession) {
    this.rows.set(session.id, structuredClone(session.toProps()));
  }
  async saveExerciseLog(session: WorkoutSession) {
    await this.save(session);
  }
}

export class InMemoryWorkoutSkipRepository implements WorkoutSkipRepository {
  rows: WorkoutSkip[] = [];
  async add(skip: WorkoutSkip) {
    this.rows.push(skip);
  }
  async exists(id: string) {
    return this.rows.some((r) => r.id === id);
  }
}

export class InMemoryPlanCatalog implements PlanCatalog {
  constructor(
    public plans: PlanSequence[],
    public templates: TemplateSnapshot[],
    public exercises: ExerciseInfo[],
    public autoExercises: AutoExerciseInfo[] = [],
  ) {}
  async listAutoExercises() {
    return this.autoExercises;
  }
  async findPlanById(id: string) {
    return this.plans.find((p) => p.id === id) ?? null;
  }
  async findPlanByCode(code: string) {
    return this.plans.find((p) => p.code === code) ?? null;
  }
  async findTemplateById(id: string) {
    return this.templates.find((t) => t.id === id) ?? null;
  }
  async findExercisesByIds(ids: string[]) {
    return this.exercises.filter((e) => ids.includes(e.id));
  }
  async findExerciseBySlug(slug: string) {
    return this.exercises.find((e) => e.slug === slug) ?? null;
  }
  async templateStats(templateId: string) {
    const t = this.templates.find((x) => x.id === templateId);
    return {
      exerciseCount: t?.items.length ?? 0,
      estimatedMinutes: estimateMinutes(t?.items ?? []),
    };
  }
}

export class InMemoryTrainingQueries implements TrainingQueries {
  constructor(
    private readonly sessions: InMemoryWorkoutSessionRepository,
    private readonly skips: InMemoryWorkoutSkipRepository,
    private readonly catalog: InMemoryPlanCatalog,
  ) {}

  private candidates(userId: string) {
    return [...this.sessions.rows.values()]
      .filter((s) => s.userId === userId)
      .flatMap((s) =>
        s.exerciseLogs.map((l) => ({
          sessionId: s.id,
          sessionStatus: s.status,
          exerciseId: l.exerciseId,
          completedAt: l.completedAt,
          sets: l.sets,
        })),
      );
  }

  async findLastPerformance(userId: string, exerciseId: string, excludeSessionId: string | null) {
    return selectLastPerformance(this.candidates(userId), exerciseId, excludeSessionId);
  }

  async listHistory(userId: string, cursor: HistoryCursor | null, limit: number) {
    const rows: HistoryRow[] = [
      ...[...this.sessions.rows.values()]
        .filter((s) => s.userId === userId && s.status === 'COMPLETED')
        .map((s) => ({
          kind: 'session' as const,
          id: s.id,
          workoutName: s.workoutName,
          startedAt: s.startedAt,
          finishedAt: s.finishedAt!,
          exercisesDone: s.exerciseLogs.filter((l) => l.status === 'DONE').length,
          exerciseCount: s.exerciseLogs.length,
        })),
      ...this.skips.rows
        .filter((k) => k.userId === userId)
        .map((k) => ({
          kind: 'skip' as const,
          id: k.id,
          workoutName:
            this.catalog.templates.find((t) => t.id === k.workoutTemplateId)?.name ?? '—',
          skippedAt: k.skippedAt,
        })),
    ];
    const at = (r: HistoryRow) => (r.kind === 'session' ? r.finishedAt : r.skippedAt).getTime();
    return rows
      .filter(
        (r) =>
          !cursor ||
          at(r) < cursor.at.getTime() ||
          (at(r) === cursor.at.getTime() && r.id < cursor.id),
      )
      .sort((a, b) => at(b) - at(a) || (b.id < a.id ? -1 : 1))
      .slice(0, limit);
  }

  async exerciseHistory(userId: string, exerciseId: string, limit: number) {
    return [...this.sessions.rows.values()]
      .filter((s) => s.userId === userId && s.status === 'COMPLETED')
      .flatMap((s) =>
        s.exerciseLogs
          .filter(
            (l) => l.exerciseId === exerciseId && l.completedAt && l.sets.some((x) => x.completed),
          )
          .map((l) => ({
            sessionId: s.id,
            exerciseLogId: l.id,
            completedAt: l.completedAt!,
            workoutName: s.workoutName,
            sets: l.sets.filter((x) => x.completed).map(({ completed: _c, ...rest }) => rest),
          })),
      )
      .sort((a, b) => b.completedAt.getTime() - a.completedAt.getTime())
      .slice(0, limit);
  }

  async lastDoneAtByExercise(userId: string) {
    const out = new Map<string, Date>();
    for (const c of this.candidates(userId)) {
      if (c.sessionStatus !== 'COMPLETED' || !c.completedAt) continue;
      if (!c.sets.some((x) => x.completed)) continue;
      const prev = out.get(c.exerciseId);
      if (!prev || prev < c.completedAt) out.set(c.exerciseId, c.completedAt);
    }
    return out;
  }
}

export class FixedTimezoneProvider implements UserTimezoneProvider {
  constructor(private readonly tz = 'America/Sao_Paulo') {}
  async timezoneOf() {
    return this.tz;
  }
}
