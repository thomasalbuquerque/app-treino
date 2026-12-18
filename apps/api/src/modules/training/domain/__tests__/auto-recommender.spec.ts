import { describe, expect, it } from 'vitest';
import {
  recommendAutoWorkout,
  type AutoExerciseCandidate,
  type MovementPattern,
} from '../services/auto-recommender.js';

const c = (exerciseId: string, pattern: MovementPattern): AutoExerciseCandidate => ({
  exerciseId,
  pattern,
  sets: 3,
  targetType: 'REPS_RANGE',
  targetMin: 8,
  targetMax: 12,
  restSeconds: 90,
});

const CATALOG = [
  c('supino', 'HORIZONTAL_PRESS'),
  c('supino-neutro', 'HORIZONTAL_PRESS'),
  c('desenvolvimento', 'VERTICAL_PRESS'),
  c('crucifixo', 'CHEST_FLY'),
  c('elevacao-lateral', 'LATERAL_RAISE'),
  c('triceps-corda', 'TRICEPS'),
  c('triceps-frances', 'TRICEPS'),
  c('triceps-testa', 'TRICEPS'),
  c('puxada', 'VERTICAL_PULL'),
  c('remada', 'HORIZONTAL_PULL'),
  c('face-pull', 'REAR_DELT'),
  c('pulldown', 'LAT_ISOLATION'),
  c('encolhimento', 'SHRUG'),
  c('rosca', 'BICEPS'),
  c('martelo', 'BICEPS'),
  c('goblet', 'SQUAT'),
  c('bulgaro', 'LUNGE'),
  c('stiff', 'HINGE'),
  c('pelvica', 'GLUTE_BRIDGE'),
  c('flexora', 'KNEE_FLEXION'),
  c('panturrilha', 'CALF'),
  c('abdominal', 'CORE'),
  c('prancha', 'CORE'),
];

const TZ = 'America/Sao_Paulo';
// Friday 2026-12-18 18:00 in São Paulo
const NOW = new Date('2026-12-18T21:00:00Z');
const daysAgo = (n: number, hourUtc = 21) => new Date(Date.UTC(2026, 11, 18 - n, hourUtc, 0, 0));

function run(done: Record<string, Date>) {
  return recommendAutoWorkout({
    exercises: CATALOG,
    lastDoneAt: new Map(Object.entries(done)),
    now: NOW,
    timeZone: TZ,
  });
}

const ids = (xs: AutoExerciseCandidate[]) => xs.map((x) => x.exerciseId);

describe('recommendAutoWorkout', () => {
  it('starts with Push when there is no history', () => {
    const r = run({});
    expect(r.recommended).toBe('PUSH');
    expect(r.allResting).toBe(false);
    expect(ids(r.workouts.PUSH)).toEqual([
      'supino',
      'desenvolvimento',
      'crucifixo',
      'elevacao-lateral',
      'triceps-corda',
      'triceps-frances',
      'abdominal',
    ]);
  });

  it('follows Push → Pull → Legs: after Push comes Pull', () => {
    const r = run({ supino: daysAgo(1), puxada: daysAgo(3), goblet: daysAgo(2) });
    // Pull (3 days) is the oldest; Push rests (yesterday).
    expect(r.recommended).toBe('PULL');
  });

  it('picks the category trained longest ago', () => {
    const r = run({ supino: daysAgo(3), puxada: daysAgo(2), goblet: daysAgo(4) });
    expect(r.recommended).toBe('LEGS');
  });

  it('one chest exercise yesterday rests the whole Push category (no triceps today)', () => {
    const r = run({ crucifixo: daysAgo(1), puxada: daysAgo(1), goblet: daysAgo(5) });
    expect(r.categories.find((x) => x.category === 'PUSH')).toMatchObject({
      daysAgo: 1,
      resting: true,
    });
    expect(r.recommended).toBe('LEGS');
  });

  it('never-trained categories go first, in rotation order after the last one', () => {
    expect(run({ puxada: daysAgo(1) }).recommended).toBe('LEGS');
    expect(run({ goblet: daysAgo(1) }).recommended).toBe('PUSH');
  });

  it('uses local calendar days (late-night workout counts as yesterday)', () => {
    // 23:30 in São Paulo on Wednesday = 02:30Z Thursday; today is Friday → 2 days ago
    const r = run({ supino: new Date('2026-12-17T02:30:00Z') });
    expect(r.categories.find((x) => x.category === 'PUSH')).toMatchObject({
      daysAgo: 2,
      resting: false,
    });
  });

  it('flags allResting and still suggests the oldest category', () => {
    const r = run({ supino: daysAgo(0), puxada: daysAgo(1, 12), goblet: daysAgo(1, 20) });
    expect(r.allResting).toBe(true);
    expect(r.recommended).toBe('PULL');
  });

  it('rotates variations: picks the exercise of each slot done longest ago', () => {
    const r = run({
      supino: daysAgo(4),
      'supino-neutro': daysAgo(11),
      'triceps-corda': daysAgo(4),
      'triceps-frances': daysAgo(11),
      'triceps-testa': daysAgo(4),
    });
    expect(ids(r.workouts.PUSH).slice(0, 1)).toEqual(['supino-neutro']);
    const triceps = r.workouts.PUSH.filter((x) => x.pattern === 'TRICEPS');
    expect(ids(triceps)).toEqual(['triceps-frances', 'triceps-corda']);
  });

  it('builds Pull and Legs from their slots without repeating an exercise', () => {
    const r = run({ pulldown: daysAgo(3), encolhimento: daysAgo(10) });
    expect(ids(r.workouts.PULL)).toEqual([
      'puxada',
      'remada',
      'face-pull',
      'encolhimento',
      'rosca',
      'martelo',
      'abdominal',
    ]);
    const legs = ids(r.workouts.LEGS);
    expect(legs.slice(0, 5)).toEqual(['goblet', 'stiff', 'bulgaro', 'flexora', 'panturrilha']);
    expect(new Set(legs).size).toBe(legs.length);
  });

  it('adds core only when it was not trained today or yesterday', () => {
    expect(ids(run({ abdominal: daysAgo(1) }).workouts.PUSH)).not.toContain('prancha');
    expect(ids(run({ abdominal: daysAgo(2) }).workouts.PUSH).at(-1)).toBe('prancha');
  });
});
