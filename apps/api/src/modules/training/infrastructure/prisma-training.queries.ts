import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../shared/infrastructure/prisma.service.js';
import { DEFAULT_TIMEZONE } from '../../identity/domain/user.entity.js';
import { selectLastPerformance } from '../domain/index.js';
import type {
  ExerciseHistoryRow,
  HistoryCursor,
  HistoryRow,
  TrainingQueries,
  UserTimezoneProvider,
} from '../application/ports.js';
import { decimalToNumber } from './mappers.js';

const completedSets = { where: { completed: true }, orderBy: { setNumber: 'asc' as const } };

@Injectable()
export class PrismaTrainingQueries implements TrainingQueries {
  constructor(private readonly prisma: PrismaService) {}

  async findLastPerformance(userId: string, exerciseId: string, excludeSessionId: string | null) {
    const log = await this.prisma.db.exerciseLog.findFirst({
      where: {
        exerciseId,
        completedAt: { not: null },
        sets: { some: { completed: true } },
        session: {
          userId,
          status: 'COMPLETED',
          ...(excludeSessionId ? { id: { not: excludeSessionId } } : {}),
        },
      },
      orderBy: [{ completedAt: 'desc' }, { id: 'desc' }],
      include: { sets: completedSets, session: { select: { id: true, status: true } } },
    });
    if (!log) return null;
    return selectLastPerformance(
      [
        {
          sessionId: log.session.id,
          sessionStatus: log.session.status,
          exerciseId: log.exerciseId,
          completedAt: log.completedAt,
          sets: log.sets.map((s) => ({
            setNumber: s.setNumber,
            loadKg: decimalToNumber(s.loadKg),
            reps: s.reps,
            durationSeconds: s.durationSeconds,
            completed: s.completed,
          })),
        },
      ],
      exerciseId,
      excludeSessionId,
    );
  }

  async listHistory(userId: string, cursor: HistoryCursor | null, limit: number) {
    const before = (field: 'finishedAt' | 'skippedAt') =>
      cursor
        ? { OR: [{ [field]: { lt: cursor.at } }, { [field]: cursor.at, id: { lt: cursor.id } }] }
        : {};

    const [sessions, skips] = await Promise.all([
      this.prisma.db.workoutSession.findMany({
        where: { userId, status: 'COMPLETED', finishedAt: { not: null }, ...before('finishedAt') },
        orderBy: [{ finishedAt: 'desc' }, { id: 'desc' }],
        take: limit,
        include: { exerciseLogs: { select: { status: true } } },
      }),
      this.prisma.db.workoutSkip.findMany({
        where: { userId, ...before('skippedAt') },
        orderBy: [{ skippedAt: 'desc' }, { id: 'desc' }],
        take: limit,
        include: { workoutTemplate: { select: { name: true } } },
      }),
    ]);

    const rows: HistoryRow[] = [
      ...sessions.map((s) => ({
        kind: 'session' as const,
        id: s.id,
        workoutName: s.workoutName,
        startedAt: s.startedAt,
        finishedAt: s.finishedAt!,
        exercisesDone: s.exerciseLogs.filter((l) => l.status === 'DONE').length,
        exerciseCount: s.exerciseLogs.length,
      })),
      ...skips.map((k) => ({
        kind: 'skip' as const,
        id: k.id,
        workoutName: k.workoutTemplate.name,
        skippedAt: k.skippedAt,
      })),
    ];
    const at = (r: HistoryRow) => (r.kind === 'session' ? r.finishedAt : r.skippedAt).getTime();
    return rows
      .sort((a, b) => at(b) - at(a) || (b.id < a.id ? -1 : b.id > a.id ? 1 : 0))
      .slice(0, limit);
  }

  async exerciseHistory(userId: string, exerciseId: string, limit: number) {
    const logs = await this.prisma.db.exerciseLog.findMany({
      where: {
        exerciseId,
        completedAt: { not: null },
        sets: { some: { completed: true } },
        session: { userId, status: 'COMPLETED' },
      },
      orderBy: [{ completedAt: 'desc' }, { id: 'desc' }],
      take: limit,
      include: { sets: completedSets, session: { select: { id: true, workoutName: true } } },
    });
    return logs.map((l): ExerciseHistoryRow => ({
      sessionId: l.session.id,
      exerciseLogId: l.id,
      completedAt: l.completedAt!,
      workoutName: l.session.workoutName,
      sets: l.sets.map((s) => ({
        setNumber: s.setNumber,
        loadKg: decimalToNumber(s.loadKg),
        reps: s.reps,
        durationSeconds: s.durationSeconds,
      })),
    }));
  }

  async lastDoneAtByExercise(userId: string) {
    const rows = await this.prisma.db.exerciseLog.groupBy({
      by: ['exerciseId'],
      where: {
        completedAt: { not: null },
        sets: { some: { completed: true } },
        session: { userId, status: 'COMPLETED' },
      },
      _max: { completedAt: true },
    });
    return new Map(
      rows
        .filter((r) => r._max.completedAt)
        .map((r) => [r.exerciseId, r._max.completedAt!] as const),
    );
  }
}

@Injectable()
export class PrismaUserTimezoneProvider implements UserTimezoneProvider {
  constructor(private readonly prisma: PrismaService) {}

  async timezoneOf(userId: string) {
    const u = await this.prisma.db.user.findUnique({
      where: { id: userId },
      select: { timezone: true },
    });
    return u?.timezone ?? DEFAULT_TIMEZONE;
  }
}
