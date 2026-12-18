import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import argon2 from 'argon2';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { exercises, parseTarget, plans } from './seed-data.js';

const DEFAULT_PLAN_CODE = 'PLAN_4X';
/** Retired workouts park their positions here, far from the active 0..n-1 range. */
const RETIRED_POSITION_BASE = 10_000;

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is not set');
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

  try {
    // 1) Exercise catalog (upsert by slug)
    const exerciseIds = new Map<string, string>();
    for (const { auto, ...e } of exercises) {
      const target = parseTarget(auto);
      const data = {
        ...e,
        imagePath: `/exercises/${e.slug}.webp`,
        autoSets: target.sets,
        autoTargetType: target.targetType,
        autoTargetMin: target.targetMin,
        autoTargetMax: target.targetMax,
      };
      const row = await prisma.exercise.upsert({
        where: { slug: e.slug },
        create: { id: randomUUID(), ...data },
        update: data,
      });
      exerciseIds.set(e.slug, row.id);
    }

    // 2) Plans, templates and items (upsert by code / position)
    for (const p of plans) {
      const plan = await prisma.workoutPlan.upsert({
        where: { code: p.code },
        create: { id: randomUUID(), code: p.code, name: p.name },
        update: { name: p.name },
      });

      await prisma.$transaction(async (tx) => {
        // Move existing positions out of the way so reordering never violates (planId, position).
        await tx.workoutTemplate.updateMany({
          where: { planId: plan.id },
          data: { position: { increment: 1000 } },
        });

        for (const [position, w] of p.workouts.entries()) {
          const template = await tx.workoutTemplate.upsert({
            where: { planId_code: { planId: plan.id, code: w.code } },
            create: {
              id: randomUUID(),
              planId: plan.id,
              code: w.code,
              name: w.name,
              position,
              suggestedWeekday: w.suggestedWeekday,
            },
            update: {
              name: w.name,
              position,
              suggestedWeekday: w.suggestedWeekday,
              retiredAt: null,
            },
          });

          for (const [itemPosition, [slug, notation]] of w.items.entries()) {
            const exerciseId = exerciseIds.get(slug);
            if (!exerciseId) throw new Error(`Unknown exercise slug "${slug}" in ${w.code}`);
            const exercise = exercises.find((e) => e.slug === slug)!;
            const target = parseTarget(notation);
            const data = {
              exerciseId,
              sets: target.sets,
              targetType: target.targetType,
              targetMin: target.targetMin,
              targetMax: target.targetMax,
              restSeconds: exercise.defaultRestSeconds,
            };
            await tx.workoutTemplateItem.upsert({
              where: { templateId_position: { templateId: template.id, position: itemPosition } },
              create: {
                id: randomUUID(),
                templateId: template.id,
                position: itemPosition,
                ...data,
              },
              update: data,
            });
          }
          await tx.workoutTemplateItem.deleteMany({
            where: { templateId: template.id, position: { gte: w.items.length } },
          });
        }

        // Workouts no longer in this plan: delete if never used, otherwise retire them
        // (hidden from the plan, kept so history and in-flight sessions stay valid).
        const removed = await tx.workoutTemplate.findMany({
          where: { planId: plan.id, code: { notIn: p.workouts.map((w) => w.code) } },
          orderBy: { position: 'asc' },
          include: { _count: { select: { sessions: true, skips: true } } },
        });
        let retiredSlot = 0;
        for (const t of removed) {
          if (t._count.sessions === 0 && t._count.skips === 0) {
            await tx.workoutTemplate.delete({ where: { id: t.id } });
            console.log(`  - ${p.code}/${t.code} deleted (never used)`);
          } else {
            await tx.workoutTemplate.update({
              where: { id: t.id },
              data: {
                position: RETIRED_POSITION_BASE + retiredSlot++,
                retiredAt: t.retiredAt ?? new Date(),
              },
            });
            if (!t.retiredAt) console.log(`  - ${p.code}/${t.code} retired (has history)`);
          }
        }

        // Keep every user's pointer inside the (possibly shorter) plan.
        await tx.userProgram.updateMany({
          where: { activePlanId: plan.id, nextWorkoutPosition: { gte: p.workouts.length } },
          data: { nextWorkoutPosition: 0 },
        });
      });
      console.log(`✔ plan ${p.code}: ${p.workouts.length} workouts`);
    }

    // 3) Optional initial user
    const email = process.env.SEED_USER_EMAIL?.trim().toLowerCase();
    const password = process.env.SEED_USER_PASSWORD;
    if (email && password) {
      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        console.log(`✔ user ${email} already exists (password unchanged)`);
      } else {
        const defaultPlan = await prisma.workoutPlan.findUniqueOrThrow({
          where: { code: DEFAULT_PLAN_CODE },
        });
        const userId = randomUUID();
        await prisma.user.create({
          data: {
            id: userId,
            email,
            passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
            program: {
              create: {
                activePlanId: defaultPlan.id,
                nextWorkoutPosition: 0,
                activatedAt: new Date(),
              },
            },
          },
        });
        console.log(`✔ user ${email} created`);
      }
    }

    console.log(`✔ ${exercises.length} exercises`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
