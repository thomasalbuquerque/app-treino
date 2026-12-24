import type {
  AutoOverview,
  HomeResponse,
  SaveExerciseLogRequest,
  SessionDto,
  SessionItemDto,
  WorkoutPlanDto,
  WorkoutTemplateDto,
} from '@treino/contracts';
import { uuid } from '@/lib/uuid';
import type { LocalSession, LocalSet } from './types';

/** Builds a local session from a cached plan template (works offline). */
export function buildLocalSession(
  template: WorkoutTemplateDto,
  planId: string,
  now = new Date(),
): LocalSession {
  return {
    id: uuid(),
    planId,
    workoutTemplateId: template.id,
    workoutName: template.name,
    status: 'IN_PROGRESS',
    startedAt: now.toISOString(),
    finishedAt: null,
    updatedAt: Date.now(),
    awaitingHistory: true,
    items: template.items.map((item) => ({
      exerciseLogId: uuid(),
      position: item.position,
      status: 'PENDING',
      notes: null,
      completedAt: null,
      exercise: {
        id: item.exercise.id,
        slug: item.exercise.slug,
        name: item.exercise.name,
        muscleGroup: item.exercise.muscleGroup,
        loadType: item.exercise.loadType,
        isUnilateral: item.exercise.isUnilateral,
        imagePath: item.exercise.imagePath,
        cue: item.exercise.cue,
      },
      target: item.target,
      sets: [],
      lastPerformance: null,
      progressionHint: null,
    })),
  };
}

export function fromServer(s: SessionDto): LocalSession {
  return {
    id: s.id,
    planId: s.planId,
    workoutTemplateId: s.workoutTemplateId,
    workoutName: s.workoutName,
    status: s.status,
    startedAt: s.startedAt,
    finishedAt: s.finishedAt,
    items: s.items,
    updatedAt: Date.now(),
  };
}

/** Keeps local edits (sets, status, notes) and takes server-only data (last time, hints). */
export function mergeServerFields(local: LocalSession, server: SessionDto): LocalSession {
  const byId = new Map(server.items.map((i) => [i.exerciseLogId, i]));
  return {
    ...local,
    awaitingHistory: false,
    items: local.items.map((item) => {
      const s = byId.get(item.exerciseLogId);
      return s
        ? {
            ...item,
            lastPerformance: s.lastPerformance,
            progressionHint: s.progressionHint,
            exercise: s.exercise,
          }
        : item;
    }),
  };
}

export const hasCompletedSet = (item: SessionItemDto) => item.sets.some((s) => s.completed);

export function toSavePayload(item: SessionItemDto): SaveExerciseLogRequest {
  return {
    status: item.status,
    notes: item.notes,
    sets: item.sets.map((s) => ({
      setNumber: s.setNumber,
      loadKg: s.loadKg,
      reps: s.reps,
      durationSeconds: s.durationSeconds,
      completed: s.completed,
    })),
  };
}

/** Rows shown in the exercise screen: one per target set, plus extra sets already logged. */
export function visibleSets(item: SessionItemDto): LocalSet[] {
  const count = Math.max(item.target.sets, item.sets.length, ...item.sets.map((s) => s.setNumber));
  return Array.from({ length: count }, (_, i) => {
    const n = i + 1;
    return (
      item.sets.find((s) => s.setNumber === n) ?? {
        setNumber: n,
        loadKg: null,
        reps: null,
        durationSeconds: null,
        completed: false,
      }
    );
  });
}

/** Load prefill: same set last time, else the previous set in this session. */
export function suggestedLoad(item: SessionItemDto, setNumber: number): number | null {
  const last = item.lastPerformance?.sets.find((s) => s.setNumber === setNumber);
  if (last?.loadKg != null) return last.loadKg;
  for (let n = setNumber - 1; n >= 1; n--) {
    const prev = item.sets.find((s) => s.setNumber === n);
    if (prev?.loadKg != null) return prev.loadKg;
  }
  const lastAny = item.lastPerformance?.sets.at(-1);
  return lastAny?.loadKg ?? null;
}

export function placeholderReps(item: SessionItemDto, setNumber: number): number | null {
  const last = item.lastPerformance?.sets.find((s) => s.setNumber === setNumber);
  return item.exercise.loadType === 'TIME' ? (last?.durationSeconds ?? null) : (last?.reps ?? null);
}

export interface SessionSummary {
  durationSeconds: number;
  exercisesDone: number;
  exerciseCount: number;
  totalSets: number;
  highlights: { name: string; detail: string }[];
}

/** Progression highlights: best load or (same load) more reps/time than last time. */
export function summarize(session: LocalSession): SessionSummary {
  const end = session.finishedAt ? new Date(session.finishedAt) : new Date();
  const highlights: SessionSummary['highlights'] = [];
  let totalSets = 0;
  let exercisesDone = 0;

  for (const item of session.items) {
    const done = item.sets.filter((s) => s.completed);
    totalSets += done.length;
    if (done.length > 0) exercisesDone++;
    const last = item.lastPerformance?.sets ?? [];
    if (done.length === 0 || last.length === 0) continue;

    const isTime = item.exercise.loadType === 'TIME';
    const metric = (s: { reps: number | null; durationSeconds: number | null }) =>
      (isTime ? s.durationSeconds : s.reps) ?? 0;
    const maxLoad = (xs: { loadKg: number | null }[]) => Math.max(...xs.map((s) => s.loadKg ?? 0));
    const nowLoad = maxLoad(done);
    const prevLoad = maxLoad(last);
    if (nowLoad > prevLoad) {
      highlights.push({ name: item.exercise.name, detail: `carga ${prevLoad} → ${nowLoad} kg` });
      continue;
    }
    const nowTotal = done.reduce((a, s) => a + metric(s), 0);
    const prevTotal = last.reduce((a, s) => a + metric(s), 0);
    if (nowLoad === prevLoad && nowTotal > prevTotal) {
      const unit = isTime ? 's' : 'reps';
      highlights.push({
        name: item.exercise.name,
        detail: `${prevTotal} → ${nowTotal} ${unit} no total`,
      });
    }
  }

  return {
    durationSeconds: (end.getTime() - new Date(session.startedAt).getTime()) / 1000,
    exercisesDone,
    exerciseCount: session.items.length,
    totalSets,
    highlights,
  };
}

/** Optimistic home after finishing offline: pointer moves to the next workout (rule 3). */
export function optimisticHomeAfterFinish(
  home: HomeResponse,
  session: LocalSession,
  plans: WorkoutPlanDto[] | undefined,
): HomeResponse {
  const finishedAt = session.finishedAt ?? new Date().toISOString();
  const base: HomeResponse = {
    ...home,
    inProgressSession: null,
    completedToday: { sessionId: session.id, workoutName: session.workoutName, finishedAt },
    lastSession: { id: session.id, workoutName: session.workoutName, finishedAt },
  };
  if (home.auto) return optimisticAutoHome(base, home.auto, session.workoutTemplateId, finishedAt);
  const current = home.sequence.find((w) => w.templateId === session.workoutTemplateId);
  if (!current) return base; // other plan: pointer unchanged (rule 7)
  const next = home.sequence[(current.position + 1) % home.sequence.length]!;
  const tpl = plans?.flatMap((p) => p.workouts).find((w) => w.id === next.templateId);
  return {
    ...base,
    nextWorkout: {
      templateId: next.templateId,
      code: next.code,
      name: next.name,
      position: next.position,
      exerciseCount: tpl?.items.length ?? home.nextWorkout.exerciseCount,
      estimatedMinutes: tpl?.estimatedMinutes ?? home.nextWorkout.estimatedMinutes,
    },
    sequence: home.sequence.map((w) => ({ ...w, isNext: w.position === next.position })),
  };
}

const SPLIT: AutoOverview['recommended'][] = ['PUSH', 'PULL', 'LEGS'];

/**
 * Auto mode, offline: the finished category starts resting and the one trained longest ago
 * becomes next (same rule as the server; the exercise lists are refreshed once online).
 */
function optimisticAutoHome(
  home: HomeResponse,
  auto: AutoOverview,
  templateId: string,
  finishedAt: string,
): HomeResponse {
  const done = auto.workouts.find((w) => w.id === templateId)?.category;
  if (!done) return home;
  const categories = auto.categories.map((c) =>
    c.category === done ? { ...c, lastTrainedAt: finishedAt, daysAgo: 0, resting: true } : c,
  );
  const available = categories.filter((c) => !c.resting);
  const age = (c: (typeof categories)[number]) =>
    c.lastTrainedAt ? Date.parse(c.lastTrainedAt) : -1;
  const rank = (c: (typeof categories)[number]) =>
    (SPLIT.indexOf(c.category) - SPLIT.indexOf(done) - 1 + SPLIT.length) % SPLIT.length;
  const recommended = [...(available.length ? available : categories)].sort(
    (a, b) => age(a) - age(b) || rank(a) - rank(b),
  )[0]!.category;
  const next = auto.workouts.find((w) => w.category === recommended)!;
  return {
    ...home,
    auto: { ...auto, categories, recommended, allResting: available.length === 0 },
    nextWorkout: {
      templateId: next.id,
      code: next.code,
      name: next.name,
      position: next.position,
      exerciseCount: next.items.length,
      estimatedMinutes: next.estimatedMinutes,
    },
    sequence: home.sequence.map((w) => ({ ...w, isNext: w.templateId === next.id })),
  };
}
