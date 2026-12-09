import type {
  ExerciseLog as PrismaExerciseLog,
  SetLog as PrismaSetLog,
  WorkoutSession as PrismaWorkoutSession,
} from '../../../generated/prisma/client.js';
import type { ExerciseLogProps, SetLogProps, WorkoutSessionProps } from '../domain/index.js';

type Decimalish = { toNumber(): number } | null;

export const decimalToNumber = (d: Decimalish): number | null => (d === null ? null : d.toNumber());

export const setToDomain = (s: PrismaSetLog): SetLogProps => ({
  setNumber: s.setNumber,
  loadKg: decimalToNumber(s.loadKg),
  reps: s.reps,
  durationSeconds: s.durationSeconds,
  completed: s.completed,
});

export const exerciseLogToDomain = (
  l: PrismaExerciseLog & { sets: PrismaSetLog[] },
): ExerciseLogProps => ({
  id: l.id,
  exerciseId: l.exerciseId,
  position: l.position,
  status: l.status,
  target: {
    sets: l.targetSets,
    type: l.targetType,
    min: l.targetMin,
    max: l.targetMax,
    restSeconds: l.restSeconds,
  },
  notes: l.notes,
  completedAt: l.completedAt,
  sets: l.sets.map(setToDomain),
});

export const sessionToDomain = (
  s: PrismaWorkoutSession & { exerciseLogs: (PrismaExerciseLog & { sets: PrismaSetLog[] })[] },
): WorkoutSessionProps => ({
  id: s.id,
  userId: s.userId,
  planId: s.planId,
  workoutTemplateId: s.workoutTemplateId,
  workoutName: s.workoutName,
  status: s.status,
  startedAt: s.startedAt,
  finishedAt: s.finishedAt,
  exerciseLogs: s.exerciseLogs.map(exerciseLogToDomain),
});

export const exerciseLogToPersistence = (sessionId: string, l: ExerciseLogProps) => ({
  id: l.id,
  sessionId,
  exerciseId: l.exerciseId,
  position: l.position,
  status: l.status,
  targetSets: l.target.sets,
  targetType: l.target.type,
  targetMin: l.target.min,
  targetMax: l.target.max,
  restSeconds: l.target.restSeconds,
  notes: l.notes,
  completedAt: l.completedAt,
});
