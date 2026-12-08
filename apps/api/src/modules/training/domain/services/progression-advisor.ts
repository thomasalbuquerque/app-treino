import type { ProgressionHint } from '@treino/contracts';
import type { TargetProps } from '../value-objects/index.js';
import type { PerformanceSet } from './performance.js';

/**
 * Rule 18 — double progression.
 * REPS_RANGE: every target set done last time with reps >= max  → INCREASE_LOAD.
 * TIME_RANGE: every target set lasted >= max                    → INCREASE_TIME_OR_LOAD.
 * NEAR_FAILURE: no suggestion.
 * `lastSets` must contain only the completed sets from last time.
 */
export function adviseProgression(
  target: Pick<TargetProps, 'sets' | 'type' | 'max'>,
  lastSets: PerformanceSet[] | null,
): ProgressionHint | null {
  if (!lastSets || target.max == null || target.type === 'NEAR_FAILURE') return null;
  const relevant = [...lastSets].sort((a, b) => a.setNumber - b.setNumber).slice(0, target.sets);
  if (relevant.length < target.sets) return null;
  const max = target.max;

  if (target.type === 'REPS_RANGE') {
    return relevant.every((s) => (s.reps ?? 0) >= max) ? 'INCREASE_LOAD' : null;
  }
  return relevant.every((s) => (s.durationSeconds ?? 0) >= max) ? 'INCREASE_TIME_OR_LOAD' : null;
}
