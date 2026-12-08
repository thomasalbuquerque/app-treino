import type { LoadType, TargetType } from './enums.js';

export const LOAD_LABELS: Record<LoadType, string | null> = {
  DUMBBELL_PAIR: 'kg por halter',
  DUMBBELL_SINGLE: 'kg (1 halter)',
  CABLE: 'kg na polia',
  ANKLE_WEIGHT: 'kg na caneleira',
  BODYWEIGHT: 'carga extra (opcional)',
  TIME: null,
};

export const WALKING_LUNGE_SLUG = 'avanco-caminhando';

export function repsLabel(opts: {
  slug: string;
  isUnilateral: boolean;
  loadType: LoadType;
}): string {
  if (opts.loadType === 'TIME') return 'segundos';
  if (opts.slug === WALKING_LUNGE_SLUG) return 'passos por perna';
  return opts.isUnilateral ? 'reps (cada lado)' : 'reps';
}

/** "4 × 8–12", "3 × até 1–2 da falha", "3 × 30–60 s" */
export function formatTarget(t: {
  sets: number;
  type: TargetType;
  min: number | null;
  max: number | null;
}): string {
  switch (t.type) {
    case 'REPS_RANGE':
      return `${t.sets} × ${t.min}–${t.max}`;
    case 'NEAR_FAILURE':
      return `${t.sets} × até 1–2 da falha`;
    case 'TIME_RANGE':
      return `${t.sets} × ${t.min}–${t.max} s`;
  }
}

/** estimatedMinutes = round(sum(sets × (45 s + rest)) / 60) */
export function estimateMinutes(items: { sets: number; restSeconds: number }[]): number {
  const seconds = items.reduce((acc, i) => acc + i.sets * (45 + i.restSeconds), 0);
  return Math.round(seconds / 60);
}
