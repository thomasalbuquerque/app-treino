import { AUTO_PLAN_CODE, type TargetType } from '@treino/contracts';

/** Training's read-only view of a plan from the catalog context. */
export interface PlanWorkout {
  templateId: string;
  code: string;
  name: string;
  position: number;
  suggestedWeekday: number;
}

export interface PlanSequence {
  id: string;
  code: string;
  name: string;
  /** ordered by position, 0..n-1 */
  workouts: PlanWorkout[];
}

export interface TemplateItemSnapshot {
  exerciseId: string;
  position: number;
  sets: number;
  targetType: TargetType;
  targetMin: number | null;
  targetMax: number | null;
  restSeconds: number;
}

export interface TemplateSnapshot {
  id: string;
  planId: string;
  name: string;
  position: number;
  items: TemplateItemSnapshot[];
}

/** Auto mode: the workout is generated from the history; templates only name the category. */
export const isAutoPlan = (plan: { code: string }) => plan.code === AUTO_PLAN_CODE;
