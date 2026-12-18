/**
 * Simulates several weeks of Auto mode use for a demo user, through the app's real use cases
 * (same code as the API), with a fake clock: rest days, full workouts, partial workouts,
 * a workout chosen by hand, a discarded one, and fictitious loads/reps.
 *
 *   pnpm -F api db:simulate [report.json]
 *
 * Recreates the user simulacao@treino.local (password "simulacao123") from scratch.
 * Only runs against a local database (localhost / 127.0.0.1).
 */
import 'reflect-metadata';
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import argon2 from 'argon2';
import {
  AUTO_PLAN_CODE,
  formatTarget,
  SPLIT_LABELS,
  type HomeResponse,
  type LoadType,
  type SessionItemDto,
  type SplitCategory,
} from '@treino/contracts';
import type { Clock } from '../src/shared/application/index.js';
import { localDate } from '../src/shared/domain/index.js';
import type { AppConfig } from '../src/shared/infrastructure/config.js';
import {
  PrismaService,
  PrismaTransactionRunner,
} from '../src/shared/infrastructure/prisma.service.js';
import { ProgramProvisioner } from '../src/modules/training/application/program-provisioner.js';
import { SessionViewBuilder } from '../src/modules/training/application/session-view.builder.js';
import {
  DiscardSession,
  FinishSession,
  GetHomeOverview,
  SaveExerciseLog,
  StartSession,
  SwitchPlan,
} from '../src/modules/training/application/use-cases/index.js';
import { PrismaPlanCatalog } from '../src/modules/training/infrastructure/prisma-plan-catalog.js';
import {
  PrismaUserProgramRepository,
  PrismaWorkoutSessionRepository,
} from '../src/modules/training/infrastructure/prisma-repositories.js';
import {
  PrismaTrainingQueries,
  PrismaUserTimezoneProvider,
} from '../src/modules/training/infrastructure/prisma-training.queries.js';

const EMAIL = 'simulacao@treino.local';
const PASSWORD = 'simulacao123';
const TZ = 'America/Sao_Paulo';
/** First simulated day; the last one is START + SCHEDULE.length - 1. */
const START = '2026-11-20';

type Action =
  | { kind: 'rest' }
  | { kind: 'full' }
  /** Does only the first `exercises` of the sequence. */
  | { kind: 'partial'; exercises: number }
  /** Does every exercise, but some with fewer sets and a few very low-rep sets. */
  | { kind: 'tired' }
  /** Ignores the recommendation and picks another category. */
  | { kind: 'choose'; category: SplitCategory }
  /** Starts, logs one set, then discards the session. */
  | { kind: 'discard' };

const SCHEDULE: Action[] = [
  { kind: 'full' }, // sex 20/11
  { kind: 'full' },
  { kind: 'full' },
  { kind: 'rest' },
  { kind: 'partial', exercises: 3 },
  { kind: 'full' },
  { kind: 'rest' },
  { kind: 'rest' },
  { kind: 'tired' },
  { kind: 'partial', exercises: 4 },
  { kind: 'full' },
  { kind: 'choose', category: 'PUSH' },
  { kind: 'rest' },
  { kind: 'full' },
  { kind: 'discard' },
  { kind: 'full' },
  { kind: 'partial', exercises: 2 },
  { kind: 'full' },
  { kind: 'rest' },
  { kind: 'rest' },
  { kind: 'rest' },
  { kind: 'full' },
  { kind: 'tired' },
  { kind: 'partial', exercises: 5 },
  { kind: 'full' },
  { kind: 'rest' },
  { kind: 'full' },
  { kind: 'full' }, // qui 17/12
];

/** Starting load per exercise (kg; per dumbbell for pairs). Missing = bodyweight / time. */
const START_LOAD: Record<string, number> = {
  'supino-reto-halteres': 18,
  'supino-pegada-neutra': 16,
  'crucifixo-halteres': 10,
  'crucifixo-polia-baixa': 7.5,
  'puxada-frontal-aberta': 45,
  'puxada-fechada-supinada': 45,
  'remada-baixa-polia': 40,
  'remada-unilateral-halter': 22,
  'pulldown-braco-estendido': 20,
  'face-pull': 15,
  'crucifixo-invertido': 6,
  'encolhimento-halteres': 22,
  'desenvolvimento-sentado': 14,
  'elevacao-lateral-halteres': 8,
  'elevacao-lateral-polia': 5,
  'rosca-direta-halteres': 12,
  'rosca-martelo': 12,
  'rosca-polia-costas': 7.5,
  'triceps-corda': 20,
  'triceps-frances-polia': 17.5,
  'triceps-testa-halteres': 8,
  'agachamento-goblet': 24,
  'agachamento-bulgaro': 12,
  'stiff-halteres': 20,
  'extensao-joelho-caneleira': 4,
  'elevacao-pelvica': 26,
  'avanco-caminhando': 10,
  'flexora-halter': 10,
  'panturrilha-em-pe': 16,
  'panturrilha-sentado': 20,
};
const LOAD_STEP: Record<LoadType, number> = {
  DUMBBELL_PAIR: 2,
  DUMBBELL_SINGLE: 2,
  CABLE: 2.5,
  ANKLE_WEIGHT: 1,
  BODYWEIGHT: 0,
  TIME: 0,
};

/** Deterministic PRNG so every run produces the same history. */
function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261218);
const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));

class SimClock implements Clock {
  current = new Date();
  now() {
    return new Date(this.current);
  }
  set(d: Date) {
    this.current = new Date(d);
  }
  advance(minutes: number) {
    this.current = new Date(this.current.getTime() + minutes * 60_000);
  }
}

/** 2026-11-20 + n days, at hh:mm in São Paulo (UTC-3, no DST). */
function at(dayIndex: number, hh: number, mm = 0): Date {
  const d = new Date(`${START}T00:00:00-03:00`);
  d.setUTCDate(d.getUTCDate() + dayIndex);
  d.setUTCHours(d.getUTCHours() + hh, mm);
  return d;
}

const WEEKDAY = new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, weekday: 'short' });

interface SetReport {
  setNumber: number;
  loadKg: number | null;
  reps: number | null;
  durationSeconds: number | null;
}
interface DayReport {
  date: string;
  weekday: string;
  action: string;
  status: { category: string; lastTrained: string; resting: boolean }[];
  recommended: string;
  recommendedSequence: string[];
  allResting: boolean;
  workoutDone: string | null;
  exercises: {
    position: number;
    name: string;
    target: string;
    done: boolean;
    sets: SetReport[];
  }[];
}

/** Last performance per exercise slug, for progression. */
const lastSets = new Map<string, { load: number | null; allAtMax: boolean }>();

function performSets(item: SessionItemDto, mode: 'normal' | 'tired', fewerSets: boolean) {
  const { target, exercise } = item;
  const prev = lastSets.get(exercise.slug);
  const step = LOAD_STEP[exercise.loadType];
  let load: number | null = START_LOAD[exercise.slug] ?? null;
  if (prev?.load != null) load = prev.allAtMax && step ? prev.load + step : prev.load;
  if (exercise.loadType === 'BODYWEIGHT' || exercise.loadType === 'TIME') load = null;

  const setCount = fewerSets ? Math.max(1, target.sets - int(1, 2)) : target.sets;
  const sets: SetReport[] = [];
  let atMax = true;
  for (let n = 1; n <= setCount; n++) {
    if (target.type === 'TIME_RANGE') {
      const secs = Math.max(15, target.max! - int(0, 20) - (n - 1) * 5);
      if (secs < target.max!) atMax = false;
      sets.push({ setNumber: n, loadKg: null, reps: null, durationSeconds: secs });
      continue;
    }
    let reps =
      target.type === 'NEAR_FAILURE'
        ? Math.max(4, int(12, 18) - (n - 1) * int(1, 3))
        : Math.max(target.min! - 1, target.max! - int(0, 3) - (n - 1) * int(0, 2));
    // Tired day: the last set of some exercises fails early (2–4 reps).
    if (mode === 'tired' && n === setCount && rand() < 0.5) reps = int(2, 4);
    if (target.type === 'REPS_RANGE' && reps < target.max!) atMax = false;
    sets.push({ setNumber: n, loadKg: load, reps, durationSeconds: null });
  }
  if (fewerSets) atMax = false;
  lastSets.set(exercise.slug, { load, allAtMax: atMax });
  return sets;
}

function assertLocal(url: string) {
  const host = new URL(url).hostname;
  if (!['localhost', '127.0.0.1', '::1'].includes(host)) {
    throw new Error(`Recusando simular em "${host}": só roda contra um banco local.`);
  }
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is not set');
  assertLocal(databaseUrl);
  const reportPath = process.argv[2] ?? 'simulacao-auto.json';

  const prisma = new PrismaService({ databaseUrl } as AppConfig);
  const clock = new SimClock();
  const tx = new PrismaTransactionRunner(prisma);
  const catalog = new PrismaPlanCatalog(prisma);
  const programs = new PrismaUserProgramRepository(prisma);
  const sessions = new PrismaWorkoutSessionRepository(prisma);
  const queries = new PrismaTrainingQueries(prisma);
  const tz = new PrismaUserTimezoneProvider(prisma);
  const provisioner = new ProgramProvisioner(programs, catalog, clock);
  const views = new SessionViewBuilder(catalog, queries, tz);
  const getHome = new GetHomeOverview(provisioner, catalog, sessions, queries, tz, clock);
  const switchPlan = new SwitchPlan(provisioner, catalog, programs, sessions, tx, clock);
  const start = new StartSession(catalog, sessions, tx, views);
  const save = new SaveExerciseLog(sessions, tx, clock);
  const finish = new FinishSession(provisioner, catalog, sessions, programs, tx, views);
  const discard = new DiscardSession(sessions, tx);

  try {
    // Fresh demo user (cascade removes its sessions, skips and program).
    await prisma.client.user.deleteMany({ where: { email: EMAIL } });
    const userId = randomUUID();
    await prisma.client.user.create({
      data: {
        id: userId,
        email: EMAIL,
        name: 'Simulação',
        timezone: TZ,
        passwordHash: await argon2.hash(PASSWORD, { type: argon2.argon2id }),
      },
    });
    clock.set(at(0, 7));
    await switchPlan.execute(userId, { planCode: AUTO_PLAN_CODE });

    const days: DayReport[] = [];
    const statusOf = (home: HomeResponse) =>
      home.auto!.categories.map((c) => ({
        category: SPLIT_LABELS[c.category],
        lastTrained:
          c.daysAgo === null
            ? 'nunca'
            : c.daysAgo === 0
              ? 'hoje'
              : c.daysAgo === 1
                ? 'ontem'
                : `há ${c.daysAgo} dias`,
        resting: c.resting,
      }));

    for (let i = 0; i <= SCHEDULE.length; i++) {
      const action = SCHEDULE[i] ?? null; // the extra day = "today": recommendation only
      clock.set(at(i, 18, 30));
      const home = await getHome.execute(userId);
      const auto = home.auto!;
      const recommended = auto.workouts.find((w) => w.category === auto.recommended)!;
      const day: DayReport = {
        date: localDate(clock.now(), TZ),
        weekday: WEEKDAY.format(clock.now()).replace('.', ''),
        action: !action
          ? 'hoje (só a recomendação)'
          : {
              rest: 'sem treino',
              full: 'treino completo',
              partial: `fez só ${action.kind === 'partial' ? action.exercises : 0} exercícios`,
              tired: 'cansado: menos séries e algumas séries com 2–4 reps',
              choose: `escolheu outro treino (${action.kind === 'choose' ? SPLIT_LABELS[action.category] : ''})`,
              discard: 'começou e descartou',
            }[action.kind],
        status: statusOf(home),
        recommended: SPLIT_LABELS[auto.recommended],
        recommendedSequence: recommended.items.map(
          (it) => `${it.exercise.name} (${formatTarget(it.target)})`,
        ),
        allResting: auto.allResting,
        workoutDone: null,
        exercises: [],
      };
      days.push(day);
      if (!action || action.kind === 'rest') continue;

      const workout =
        action.kind === 'choose'
          ? auto.workouts.find((w) => w.category === action.category)!
          : recommended;
      const sessionId = randomUUID();
      const session = await start.execute(userId, {
        id: sessionId,
        workoutTemplateId: workout.id,
        startedAt: clock.now().toISOString(),
        items: workout.items.map((it) => ({
          exerciseId: it.exercise.id,
          sets: it.target.sets,
          targetType: it.target.type,
          targetMin: it.target.min,
          targetMax: it.target.max,
          restSeconds: it.target.restSeconds,
        })),
      });

      if (action.kind === 'discard') {
        const first = session.items[0]!;
        clock.advance(5);
        await save.execute(userId, sessionId, first.exerciseLogId, {
          status: 'PENDING',
          sets: [
            {
              setNumber: 1,
              loadKg: START_LOAD[first.exercise.slug] ?? null,
              reps: 8,
              completed: true,
            },
          ],
        });
        await discard.execute(userId, sessionId);
        day.workoutDone = `${workout.name} — descartado`;
        continue;
      }

      const doCount = action.kind === 'partial' ? action.exercises : session.items.length;
      for (const [idx, item] of session.items.entries()) {
        const done = idx < doCount;
        const report = {
          position: idx + 1,
          name: item.exercise.name,
          target: formatTarget(item.target),
          done,
          sets: [] as SetReport[],
        };
        if (done) {
          const tired = action.kind === 'tired';
          const sets = performSets(item, tired ? 'tired' : 'normal', tired && rand() < 0.6);
          clock.advance(int(6, 11));
          await save.execute(userId, sessionId, item.exerciseLogId, {
            status: 'DONE',
            sets: sets.map((s) => ({ ...s, completed: true })),
          });
          report.sets = sets;
        }
        day.exercises.push(report);
      }
      clock.advance(3);
      await finish.execute(userId, sessionId, clock.now());
      day.workoutDone = workout.name;
    }

    writeFileSync(reportPath, JSON.stringify({ email: EMAIL, password: PASSWORD, days }, null, 2));
    const trained = days.filter((d) => d.workoutDone && !d.workoutDone.includes('descartado'));
    console.log(`✔ ${EMAIL} / ${PASSWORD}: ${days.length - 1} dias, ${trained.length} treinos`);
    for (const d of days) {
      console.log(
        `${d.date} ${d.weekday.padEnd(4)} rec=${d.recommended.padEnd(4)} ${d.workoutDone ?? '—'}${
          d.workoutDone
            ? ` (${d.exercises.filter((e) => e.done).length}/${d.exercises.length})`
            : ''
        }`,
      );
    }
    console.log(`Relatório: ${reportPath}`);
  } finally {
    await prisma.client.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
