import { isoWeekday } from '../../../../shared/domain/index.js';
import type { PlanSequence, PlanWorkout } from '../plan.js';

/** Rule 8: the active plan's workout whose suggestedWeekday matches today in the user's timezone. */
export function calendarWorkoutFor(
  plan: PlanSequence,
  now: Date,
  timeZone: string,
): PlanWorkout | null {
  const weekday = isoWeekday(now, timeZone);
  return plan.workouts.find((w) => w.suggestedWeekday === weekday) ?? null;
}
