import type { PlanSequence, TemplateSnapshot } from '../plan.js';

export const PLAN_4X: PlanSequence = {
  id: '00000000-0000-4000-8000-000000000004',
  code: 'PLAN_4X',
  name: '4x',
  workouts: [
    { templateId: 't-ua', code: 'UPPER_A', name: 'Superior A', position: 0, suggestedWeekday: 1 },
    { templateId: 't-la', code: 'LOWER_A', name: 'Inferior A', position: 1, suggestedWeekday: 2 },
    { templateId: 't-ub', code: 'UPPER_B', name: 'Superior B', position: 2, suggestedWeekday: 4 },
    { templateId: 't-lb', code: 'LOWER_B', name: 'Inferior B', position: 3, suggestedWeekday: 5 },
  ],
};

export const PLAN_5X: PlanSequence = {
  id: '00000000-0000-4000-8000-000000000005',
  code: 'PLAN_5X',
  name: '5x',
  workouts: [
    { templateId: 't-pa', code: 'PUSH_A', name: 'Empurrar A', position: 0, suggestedWeekday: 1 },
    { templateId: 't-pla', code: 'PULL_A', name: 'Puxar A', position: 1, suggestedWeekday: 2 },
    {
      templateId: 't-lf',
      code: 'LOWER_FULL',
      name: 'Inferior completo',
      position: 2,
      suggestedWeekday: 3,
    },
    { templateId: 't-pb', code: 'PUSH_B', name: 'Empurrar B', position: 3, suggestedWeekday: 4 },
    { templateId: 't-plb', code: 'PULL_B', name: 'Puxar B', position: 4, suggestedWeekday: 5 },
  ],
};

export const TEMPLATE: TemplateSnapshot = {
  id: '11111111-1111-4111-8111-111111111111',
  planId: PLAN_4X.id,
  name: 'Superior A',
  position: 0,
  items: [
    {
      exerciseId: 'ex-supino',
      position: 0,
      sets: 4,
      targetType: 'REPS_RANGE',
      targetMin: 6,
      targetMax: 10,
      restSeconds: 150,
    },
    {
      exerciseId: 'ex-flexao',
      position: 1,
      sets: 3,
      targetType: 'NEAR_FAILURE',
      targetMin: null,
      targetMax: null,
      restSeconds: 90,
    },
    {
      exerciseId: 'ex-prancha',
      position: 2,
      sets: 3,
      targetType: 'TIME_RANGE',
      targetMin: 30,
      targetMax: 60,
      restSeconds: 60,
    },
  ],
};

export const SESSION_ID = '22222222-2222-4222-8222-222222222222';
export const LOG_IDS = [
  '33333333-3333-4333-8333-333333333330',
  '33333333-3333-4333-8333-333333333331',
  '33333333-3333-4333-8333-333333333332',
];
