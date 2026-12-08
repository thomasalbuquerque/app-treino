import { describe, expect, it } from 'vitest';
import { estimateMinutes, formatTarget, repsLabel } from './format.js';
import { SetInput } from './sessions.js';

describe('format', () => {
  it('formats targets', () => {
    expect(formatTarget({ sets: 4, type: 'REPS_RANGE', min: 8, max: 12 })).toBe('4 × 8–12');
    expect(formatTarget({ sets: 3, type: 'NEAR_FAILURE', min: null, max: null })).toBe(
      '3 × até 1–2 da falha',
    );
    expect(formatTarget({ sets: 3, type: 'TIME_RANGE', min: 30, max: 60 })).toBe('3 × 30–60 s');
  });

  it('labels reps', () => {
    expect(repsLabel({ slug: 'x', isUnilateral: true, loadType: 'CABLE' })).toBe(
      'reps (cada lado)',
    );
    expect(
      repsLabel({ slug: 'avanco-caminhando', isUnilateral: true, loadType: 'DUMBBELL_PAIR' }),
    ).toBe('passos por perna');
  });

  it('estimates minutes', () => {
    expect(estimateMinutes([{ sets: 4, restSeconds: 150 }])).toBe(13);
  });

  it('validates load decimals', () => {
    expect(SetInput.safeParse({ setNumber: 1, loadKg: 2.5, completed: true }).success).toBe(true);
    expect(SetInput.safeParse({ setNumber: 1, loadKg: 2.555, completed: true }).success).toBe(
      false,
    );
    expect(SetInput.safeParse({ setNumber: 1, loadKg: -1, completed: true }).success).toBe(false);
  });
});
