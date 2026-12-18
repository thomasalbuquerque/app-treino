import type { SplitCategory, TargetType } from '@treino/contracts';
import { localDate } from '../../../../shared/domain/index.js';

/**
 * Auto mode: the workout of the day is built from the training history instead of a fixed
 * sequence. Rules:
 *  - Each exercise has a movement pattern, which belongs to Push, Pull, Legs or Core.
 *  - A category trained today or yesterday is resting (e.g. chest yesterday → no triceps today).
 *  - Among the categories that are not resting, the one trained longest ago comes next
 *    (never trained = oldest). Ties follow the Push → Pull → Legs rotation after the last one.
 *  - Inside a workout, each slot takes the exercise of its patterns done longest ago, so
 *    variations alternate between workouts (A/B) without repeating within the same workout.
 *  - One core exercise is appended when core wasn't trained today or yesterday.
 */

export type MovementPattern =
  | 'HORIZONTAL_PRESS'
  | 'VERTICAL_PRESS'
  | 'CHEST_FLY'
  | 'LATERAL_RAISE'
  | 'TRICEPS'
  | 'VERTICAL_PULL'
  | 'HORIZONTAL_PULL'
  | 'LAT_ISOLATION'
  | 'REAR_DELT'
  | 'SHRUG'
  | 'BICEPS'
  | 'SQUAT'
  | 'LUNGE'
  | 'HINGE'
  | 'GLUTE_BRIDGE'
  | 'KNEE_EXTENSION'
  | 'KNEE_FLEXION'
  | 'CALF'
  | 'CORE';

export const PATTERN_CATEGORY: Record<MovementPattern, SplitCategory | 'CORE'> = {
  HORIZONTAL_PRESS: 'PUSH',
  VERTICAL_PRESS: 'PUSH',
  CHEST_FLY: 'PUSH',
  LATERAL_RAISE: 'PUSH',
  TRICEPS: 'PUSH',
  VERTICAL_PULL: 'PULL',
  HORIZONTAL_PULL: 'PULL',
  LAT_ISOLATION: 'PULL',
  REAR_DELT: 'PULL',
  SHRUG: 'PULL',
  BICEPS: 'PULL',
  SQUAT: 'LEGS',
  LUNGE: 'LEGS',
  HINGE: 'LEGS',
  GLUTE_BRIDGE: 'LEGS',
  KNEE_EXTENSION: 'LEGS',
  KNEE_FLEXION: 'LEGS',
  CALF: 'LEGS',
  CORE: 'CORE',
};

export const SPLIT_ORDER: readonly SplitCategory[] = ['PUSH', 'PULL', 'LEGS'];

/** Template codes of the Auto plan, one per category (seeded). */
export const AUTO_TEMPLATE_CODES: Record<SplitCategory, string> = {
  PUSH: 'AUTO_PUSH',
  PULL: 'AUTO_PULL',
  LEGS: 'AUTO_LEGS',
};

/** Slots of each workout, in execution order (big compound lifts first). */
const RECIPES: Record<SplitCategory, MovementPattern[][]> = {
  PUSH: [
    ['HORIZONTAL_PRESS'],
    ['VERTICAL_PRESS'],
    ['CHEST_FLY'],
    ['LATERAL_RAISE'],
    ['TRICEPS'],
    ['TRICEPS'],
  ],
  PULL: [
    ['VERTICAL_PULL'],
    ['HORIZONTAL_PULL'],
    ['REAR_DELT'],
    ['LAT_ISOLATION', 'SHRUG'],
    ['BICEPS'],
    ['BICEPS'],
  ],
  LEGS: [
    ['SQUAT', 'LUNGE'],
    ['HINGE'],
    ['LUNGE', 'SQUAT', 'GLUTE_BRIDGE'],
    ['KNEE_FLEXION', 'KNEE_EXTENSION'],
    ['CALF'],
  ],
};
const CORE_SLOT: MovementPattern[] = ['CORE'];

/** A category trained this many calendar days ago or less is still recovering. */
const REST_DAYS = 1;

export interface AutoExerciseCandidate {
  exerciseId: string;
  pattern: MovementPattern;
  sets: number;
  targetType: TargetType;
  targetMin: number | null;
  targetMax: number | null;
  restSeconds: number;
}

export interface CategoryStatus {
  category: SplitCategory;
  lastTrainedAt: Date | null;
  daysAgo: number | null;
  resting: boolean;
}

export interface AutoRecommendation {
  recommended: SplitCategory;
  allResting: boolean;
  /** In SPLIT_ORDER. */
  categories: CategoryStatus[];
  /** Exercises of each category's workout, in order. */
  workouts: Record<SplitCategory, AutoExerciseCandidate[]>;
}

function calendarDaysBetween(earlier: Date, later: Date, timeZone: string): number {
  const day = (d: Date) => Date.parse(`${localDate(d, timeZone)}T00:00:00Z`);
  return Math.round((day(later) - day(earlier)) / 86_400_000);
}

function latest(dates: (Date | undefined)[]): Date | null {
  let best: Date | null = null;
  for (const d of dates) if (d && (!best || d.getTime() > best.getTime())) best = d;
  return best;
}

export function recommendAutoWorkout(input: {
  /** Catalog order is the final tie-break. */
  exercises: AutoExerciseCandidate[];
  /** Last time each exercise was done (completed session, at least one completed set). */
  lastDoneAt: ReadonlyMap<string, Date>;
  now: Date;
  timeZone: string;
}): AutoRecommendation {
  const { exercises, lastDoneAt, now, timeZone } = input;

  const lastOf = (category: SplitCategory | 'CORE') =>
    latest(
      exercises
        .filter((e) => PATTERN_CATEGORY[e.pattern] === category)
        .map((e) => lastDoneAt.get(e.exerciseId)),
    );
  const daysAgoOf = (d: Date | null) =>
    d ? Math.max(0, calendarDaysBetween(d, now, timeZone)) : null;

  const categories: CategoryStatus[] = SPLIT_ORDER.map((category) => {
    const lastTrainedAt = lastOf(category);
    const daysAgo = daysAgoOf(lastTrainedAt);
    return { category, lastTrainedAt, daysAgo, resting: daysAgo !== null && daysAgo <= REST_DAYS };
  });

  const available = categories.filter((c) => !c.resting);
  const allResting = available.length === 0;
  const lastCategory = [...categories]
    .filter((c) => c.lastTrainedAt)
    .sort((a, b) => b.lastTrainedAt!.getTime() - a.lastTrainedAt!.getTime())[0]?.category;
  const rotationRank = (c: SplitCategory) => {
    const i = SPLIT_ORDER.indexOf(c);
    if (!lastCategory) return i;
    const n = SPLIT_ORDER.length;
    return (i - SPLIT_ORDER.indexOf(lastCategory) - 1 + n) % n;
  };
  const age = (c: CategoryStatus) => c.lastTrainedAt?.getTime() ?? -1; // never = oldest
  const recommended = [...(allResting ? categories : available)].sort(
    (a, b) => age(a) - age(b) || rotationRank(a.category) - rotationRank(b.category),
  )[0]!.category;

  const coreDaysAgo = daysAgoOf(lastOf('CORE'));
  const includeCore = coreDaysAgo === null || coreDaysAgo > REST_DAYS;

  const build = (category: SplitCategory) => {
    const slots = includeCore ? [...RECIPES[category], CORE_SLOT] : RECIPES[category];
    const used = new Set<string>();
    const picked: AutoExerciseCandidate[] = [];
    for (const slot of slots) {
      const best = exercises
        .map((e, order) => ({ e, order, last: lastDoneAt.get(e.exerciseId)?.getTime() ?? 0 }))
        .filter(({ e }) => slot.includes(e.pattern) && !used.has(e.exerciseId))
        .sort(
          (a, b) =>
            a.last - b.last ||
            slot.indexOf(a.e.pattern) - slot.indexOf(b.e.pattern) ||
            a.order - b.order,
        )[0];
      if (best) {
        picked.push(best.e);
        used.add(best.e.exerciseId);
      }
    }
    return picked;
  };

  return {
    recommended,
    allResting,
    categories,
    workouts: { PUSH: build('PUSH'), PULL: build('PULL'), LEGS: build('LEGS') },
  };
}
