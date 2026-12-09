import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { isUniqueViolation, PrismaService } from '../../../shared/infrastructure/prisma.service.js';
import {
  SessionAlreadyInProgressError,
  UserProgram,
  WorkoutSession,
  type ExerciseLogProps,
  type UserProgramRepository,
  type WorkoutSessionRepository,
  type WorkoutSkip,
  type WorkoutSkipRepository,
} from '../domain/index.js';
import { exerciseLogToPersistence, sessionToDomain } from './mappers.js';

const withLogs = {
  exerciseLogs: {
    include: { sets: { orderBy: { setNumber: 'asc' as const } } },
    orderBy: { position: 'asc' as const },
  },
};

@Injectable()
export class PrismaUserProgramRepository implements UserProgramRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByUserId(userId: string) {
    const row = await this.prisma.db.userProgram.findUnique({ where: { userId } });
    return row ? UserProgram.restore(row) : null;
  }

  async save(program: UserProgram) {
    const p = program.toProps();
    await this.prisma.db.userProgram.upsert({
      where: { userId: p.userId },
      create: p,
      update: {
        activePlanId: p.activePlanId,
        nextWorkoutPosition: p.nextWorkoutPosition,
        activatedAt: p.activatedAt,
      },
    });
  }
}

@Injectable()
export class PrismaWorkoutSessionRepository implements WorkoutSessionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string) {
    const row = await this.prisma.db.workoutSession.findUnique({
      where: { id },
      include: withLogs,
    });
    return row ? WorkoutSession.restore(sessionToDomain(row)) : null;
  }

  async findInProgressByUser(userId: string) {
    const row = await this.prisma.db.workoutSession.findFirst({
      where: { userId, status: 'IN_PROGRESS' },
      include: withLogs,
    });
    return row ? WorkoutSession.restore(sessionToDomain(row)) : null;
  }

  async findLatestCompletedByUser(userId: string) {
    const row = await this.prisma.db.workoutSession.findFirst({
      where: { userId, status: 'COMPLETED' },
      orderBy: [{ finishedAt: 'desc' }, { id: 'desc' }],
      include: withLogs,
    });
    return row ? WorkoutSession.restore(sessionToDomain(row)) : null;
  }

  async save(session: WorkoutSession) {
    const p = session.toProps();
    try {
      await this.prisma.db.workoutSession.upsert({
        where: { id: p.id },
        create: {
          id: p.id,
          userId: p.userId,
          planId: p.planId,
          workoutTemplateId: p.workoutTemplateId,
          workoutName: p.workoutName,
          status: p.status,
          startedAt: p.startedAt,
          finishedAt: p.finishedAt,
        },
        update: { status: p.status, finishedAt: p.finishedAt },
      });
    } catch (e) {
      if (isUniqueViolation(e, 'one_in_progress')) throw new SessionAlreadyInProgressError();
      throw e;
    }
    for (const log of p.exerciseLogs) await this.upsertLog(p.id, log);
  }

  async saveExerciseLog(session: WorkoutSession, exerciseLogId: string) {
    const log = session.toProps().exerciseLogs.find((l) => l.id === exerciseLogId);
    if (!log) throw new Error(`Log ${exerciseLogId} not in session`);
    await this.prisma.db.workoutSession.update({
      where: { id: session.id },
      data: { updatedAt: new Date() },
    });
    await this.upsertLog(session.id, log);
  }

  /** Upserts the log and replaces all of its sets (callers run inside a transaction). */
  private async upsertLog(sessionId: string, log: ExerciseLogProps) {
    const db = this.prisma.db;
    const data = exerciseLogToPersistence(sessionId, log);
    const { id: _id, sessionId: _s, exerciseId: _e, position: _p, ...mutable } = data;
    await db.exerciseLog.upsert({ where: { id: log.id }, create: data, update: mutable });
    await db.setLog.deleteMany({ where: { exerciseLogId: log.id } });
    if (log.sets.length > 0) {
      await db.setLog.createMany({
        data: log.sets.map((s) => ({
          id: randomUUID(),
          exerciseLogId: log.id,
          setNumber: s.setNumber,
          loadKg: s.loadKg,
          reps: s.reps,
          durationSeconds: s.durationSeconds,
          completed: s.completed,
        })),
      });
    }
  }
}

@Injectable()
export class PrismaWorkoutSkipRepository implements WorkoutSkipRepository {
  constructor(private readonly prisma: PrismaService) {}

  async add(skip: WorkoutSkip) {
    await this.prisma.db.workoutSkip.create({ data: skip });
  }

  async exists(id: string) {
    return (await this.prisma.db.workoutSkip.count({ where: { id } })) > 0;
  }
}
