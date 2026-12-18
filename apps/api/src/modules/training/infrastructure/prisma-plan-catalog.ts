import { Injectable } from '@nestjs/common';
import { estimateMinutes } from '@treino/contracts';
import { PrismaService } from '../../../shared/infrastructure/prisma.service.js';
import type { PlanSequence, TemplateSnapshot } from '../domain/index.js';
import type { AutoExerciseInfo, ExerciseInfo, PlanCatalog } from '../application/ports.js';

const exerciseSelect = {
  id: true,
  slug: true,
  name: true,
  muscleGroup: true,
  loadType: true,
  isUnilateral: true,
  imagePath: true,
  cue: true,
} as const;

/** Training's read access to catalog data (plans, templates, exercises). */
@Injectable()
export class PrismaPlanCatalog implements PlanCatalog {
  constructor(private readonly prisma: PrismaService) {}

  private async findPlan(where: { id: string } | { code: string }): Promise<PlanSequence | null> {
    const plan = await this.prisma.db.workoutPlan.findUnique({
      where,
      include: { workouts: { where: { retiredAt: null }, orderBy: { position: 'asc' } } },
    });
    if (!plan) return null;
    return {
      id: plan.id,
      code: plan.code,
      name: plan.name,
      workouts: plan.workouts.map((w) => ({
        templateId: w.id,
        code: w.code,
        name: w.name,
        position: w.position,
        suggestedWeekday: w.suggestedWeekday,
      })),
    };
  }

  findPlanById(id: string) {
    return this.findPlan({ id });
  }

  findPlanByCode(code: string) {
    return this.findPlan({ code });
  }

  async findTemplateById(id: string): Promise<TemplateSnapshot | null> {
    const t = await this.prisma.db.workoutTemplate.findUnique({
      where: { id },
      include: { items: { orderBy: { position: 'asc' } } },
    });
    if (!t) return null;
    return {
      id: t.id,
      planId: t.planId,
      name: t.name,
      position: t.position,
      items: t.items.map((i) => ({
        exerciseId: i.exerciseId,
        position: i.position,
        sets: i.sets,
        targetType: i.targetType,
        targetMin: i.targetMin,
        targetMax: i.targetMax,
        restSeconds: i.restSeconds,
      })),
    };
  }

  findExercisesByIds(ids: string[]): Promise<ExerciseInfo[]> {
    return this.prisma.db.exercise.findMany({ where: { id: { in: ids } }, select: exerciseSelect });
  }

  findExerciseBySlug(slug: string): Promise<ExerciseInfo | null> {
    return this.prisma.db.exercise.findUnique({ where: { slug }, select: exerciseSelect });
  }

  async listAutoExercises(): Promise<AutoExerciseInfo[]> {
    const rows = await this.prisma.db.exercise.findMany({
      where: { pattern: { not: null }, autoSets: { not: null }, autoTargetType: { not: null } },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      select: {
        ...exerciseSelect,
        defaultRestSeconds: true,
        pattern: true,
        autoSets: true,
        autoTargetType: true,
        autoTargetMin: true,
        autoTargetMax: true,
      },
    });
    return rows.map(
      ({ pattern, autoSets, autoTargetType, autoTargetMin, autoTargetMax, ...e }) => ({
        ...e,
        pattern: pattern!,
        sets: autoSets!,
        targetType: autoTargetType!,
        targetMin: autoTargetMin,
        targetMax: autoTargetMax,
      }),
    );
  }

  async templateStats(templateId: string) {
    const items = await this.prisma.db.workoutTemplateItem.findMany({
      where: { templateId },
      select: { sets: true, restSeconds: true },
    });
    return { exerciseCount: items.length, estimatedMinutes: estimateMinutes(items) };
  }
}
