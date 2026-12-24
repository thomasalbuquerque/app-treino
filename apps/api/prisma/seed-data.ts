/**
 * Seed data: exercise catalog and workout plans.
 * To add a new plan (e.g. PLAN_3X), append an entry to `plans` and run `pnpm db:seed`.
 * Target notation: "4x8-12" (REPS_RANGE), "3xF" (NEAR_FAILURE), "3x30-60s" (TIME_RANGE).
 */
export type LoadTypeSeed =
  'DUMBBELL_PAIR' | 'DUMBBELL_SINGLE' | 'CABLE' | 'ANKLE_WEIGHT' | 'BODYWEIGHT' | 'TIME';

export type MovementPatternSeed =
  | 'HORIZONTAL_PRESS'
  | 'VERTICAL_PRESS'
  | 'CHEST_FLY'
  | 'LATERAL_RAISE'
  | 'TRICEPS'
  | 'VERTICAL_PULL'
  | 'HORIZONTAL_PULL'
  | 'LAT_ISOLATION'
  | 'REAR_DELT'
  | 'SHRUG'
  | 'BICEPS'
  | 'SQUAT'
  | 'LUNGE'
  | 'HINGE'
  | 'GLUTE_BRIDGE'
  | 'KNEE_EXTENSION'
  | 'KNEE_FLEXION'
  | 'CALF'
  | 'CORE';

export interface ExerciseSeed {
  slug: string;
  name: string;
  muscleGroup: string;
  loadType: LoadTypeSeed;
  isUnilateral: boolean;
  defaultRestSeconds: number;
  cue: string;
  /** Auto mode: movement pattern (category + slot) and default prescription. */
  pattern: MovementPatternSeed;
  auto: string;
}

export interface PlanSeed {
  code: string;
  name: string;
  workouts: {
    code: string;
    name: string;
    suggestedWeekday: number;
    items: [slug: string, target: string][];
  }[];
}

const ex = (
  slug: string,
  name: string,
  muscleGroup: string,
  loadType: LoadTypeSeed,
  isUnilateral: boolean,
  defaultRestSeconds: number,
  cue: string,
  pattern: MovementPatternSeed,
  auto: string,
): ExerciseSeed => ({
  slug,
  name,
  muscleGroup,
  loadType,
  isUnilateral,
  defaultRestSeconds,
  cue,
  pattern,
  auto,
});

/** Rest between sets, in seconds: longer for the heavy compound lifts, shorter for the others. */
const COMPOUND_REST = 80;
const REST = 50;

export const exercises: ExerciseSeed[] = [
  ex(
    'supino-reto-halteres',
    'Supino reto com halteres',
    'Peito',
    'DUMBBELL_PAIR',
    false,
    COMPOUND_REST,
    'Desça até o peito, cotovelos a ~45° do tronco.',
    'HORIZONTAL_PRESS',
    '4x6-10',
  ),
  ex(
    'supino-pegada-neutra',
    'Supino reto pegada neutra',
    'Peito',
    'DUMBBELL_PAIR',
    false,
    COMPOUND_REST,
    'Palmas viradas uma para a outra, cotovelos perto do corpo.',
    'HORIZONTAL_PRESS',
    '4x8-12',
  ),
  ex(
    'flexao-pes-elevados',
    'Flexão com pés elevados',
    'Peito',
    'BODYWEIGHT',
    false,
    REST,
    'Pés no banco, corpo reto, peito perto do chão.',
    'HORIZONTAL_PRESS',
    '3xF',
  ),
  ex(
    'flexao-fechada',
    'Flexão fechada',
    'Tríceps',
    'BODYWEIGHT',
    false,
    REST,
    'Mãos juntas sob o peito, cotovelos colados.',
    'TRICEPS',
    '2xF',
  ),
  ex(
    'crucifixo-halteres',
    'Crucifixo com halteres',
    'Peito',
    'DUMBBELL_PAIR',
    false,
    REST,
    'Abra em arco com cotovelos levemente dobrados.',
    'CHEST_FLY',
    '3x10-15',
  ),
  ex(
    'crucifixo-polia-baixa',
    'Crucifixo unilateral na polia baixa',
    'Peito',
    'CABLE',
    true,
    REST,
    'De baixo para cima, mão termina na frente do peito.',
    'CHEST_FLY',
    '3x12-15',
  ),
  ex(
    'puxada-frontal-aberta',
    'Puxada frontal pegada aberta',
    'Costas',
    'CABLE',
    false,
    COMPOUND_REST,
    'Barra até o peito, cotovelos para baixo e para trás.',
    'VERTICAL_PULL',
    '4x6-10',
  ),
  ex(
    'puxada-fechada-supinada',
    'Puxada pegada fechada supinada',
    'Costas',
    'CABLE',
    false,
    COMPOUND_REST,
    'Palmas para você, cotovelos perto do corpo.',
    'VERTICAL_PULL',
    '4x8-12',
  ),
  ex(
    'remada-baixa-polia',
    'Remada baixa na polia',
    'Costas',
    'CABLE',
    false,
    COMPOUND_REST,
    'Puxe até a barriga, junte as escápulas.',
    'HORIZONTAL_PULL',
    '3x8-12',
  ),
  ex(
    'remada-unilateral-halter',
    'Remada unilateral com halter',
    'Costas',
    'DUMBBELL_SINGLE',
    true,
    COMPOUND_REST,
    'Costas retas, puxe o halter até o quadril.',
    'HORIZONTAL_PULL',
    '3x8-12',
  ),
  ex(
    'pulldown-braco-estendido',
    'Pulldown com braço estendido',
    'Costas',
    'CABLE',
    false,
    REST,
    'Braços retos o tempo todo, desça até as coxas.',
    'LAT_ISOLATION',
    '3x12-15',
  ),
  ex(
    'face-pull',
    'Face pull',
    'Ombro posterior',
    'CABLE',
    false,
    REST,
    'Corda até o rosto, cotovelos altos e abertos.',
    'REAR_DELT',
    '3x12-15',
  ),
  ex(
    'crucifixo-invertido',
    'Crucifixo invertido',
    'Ombro posterior',
    'DUMBBELL_PAIR',
    false,
    REST,
    'De bruços no banco, abra os braços até a altura dos ombros.',
    'REAR_DELT',
    '3x12-20',
  ),
  ex(
    'encolhimento-halteres',
    'Encolhimento com halteres',
    'Trapézio',
    'DUMBBELL_PAIR',
    false,
    REST,
    'Suba os ombros em direção às orelhas, braços retos.',
    'SHRUG',
    '3x10-15',
  ),
  ex(
    'desenvolvimento-sentado',
    'Desenvolvimento com halteres sentado',
    'Ombro',
    'DUMBBELL_PAIR',
    false,
    COMPOUND_REST,
    'Empurre acima da cabeça sem travar os cotovelos.',
    'VERTICAL_PRESS',
    '3x8-12',
  ),
  ex(
    'elevacao-lateral-halteres',
    'Elevação lateral com halteres',
    'Ombro',
    'DUMBBELL_PAIR',
    false,
    REST,
    'Suba até a altura dos ombros, formando um T.',
    'LATERAL_RAISE',
    '4x12-20',
  ),
  ex(
    'elevacao-lateral-polia',
    'Elevação lateral unilateral na polia',
    'Ombro',
    'CABLE',
    true,
    REST,
    'Cabo cruzando na frente do corpo, suba até o ombro.',
    'LATERAL_RAISE',
    '3x12-20',
  ),
  ex(
    'rosca-direta-halteres',
    'Rosca direta com halteres',
    'Bíceps',
    'DUMBBELL_PAIR',
    false,
    REST,
    'Cotovelos fixos ao lado do corpo.',
    'BICEPS',
    '3x8-12',
  ),
  ex(
    'rosca-martelo',
    'Rosca martelo',
    'Bíceps',
    'DUMBBELL_PAIR',
    false,
    REST,
    'Palmas viradas uma para a outra o tempo todo.',
    'BICEPS',
    '3x10-15',
  ),
  ex(
    'rosca-polia-costas',
    'Rosca na polia de costas',
    'Bíceps',
    'CABLE',
    true,
    REST,
    'De costas para a polia, cotovelo atrás do corpo.',
    'BICEPS',
    '3x10-15',
  ),
  ex(
    'triceps-corda',
    'Tríceps corda na polia alta',
    'Tríceps',
    'CABLE',
    false,
    REST,
    'Cotovelos colados, abra a corda embaixo.',
    'TRICEPS',
    '3x10-15',
  ),
  ex(
    'triceps-frances-polia',
    'Tríceps francês na polia',
    'Tríceps',
    'CABLE',
    false,
    REST,
    'De costas para a polia, estenda os braços à frente da cabeça.',
    'TRICEPS',
    '3x10-15',
  ),
  ex(
    'triceps-testa-halteres',
    'Tríceps testa com halteres',
    'Tríceps',
    'DUMBBELL_PAIR',
    false,
    REST,
    'Só o cotovelo dobra, halteres ao lado da cabeça.',
    'TRICEPS',
    '3x8-12',
  ),
  ex(
    'agachamento-goblet',
    'Agachamento goblet',
    'Quadríceps',
    'DUMBBELL_SINGLE',
    false,
    COMPOUND_REST,
    'Halter no peito, tronco ereto, desça fundo.',
    'SQUAT',
    '4x8-15',
  ),
  ex(
    'agachamento-bulgaro',
    'Agachamento búlgaro',
    'Quadríceps',
    'DUMBBELL_PAIR',
    true,
    COMPOUND_REST,
    'Pé de trás no banco, desça reto.',
    'LUNGE',
    '4x8-12',
  ),
  ex(
    'stiff-halteres',
    'Stiff com halteres',
    'Posterior de coxa',
    'DUMBBELL_PAIR',
    false,
    COMPOUND_REST,
    'Quadril para trás, costas retas, halteres perto das pernas.',
    'HINGE',
    '4x8-10',
  ),
  ex(
    'extensao-joelho-caneleira',
    'Extensão de joelho com caneleira',
    'Quadríceps',
    'ANKLE_WEIGHT',
    true,
    REST,
    'Sentado no banco, estenda a perna até ficar reta.',
    'KNEE_EXTENSION',
    '3x15-20',
  ),
  ex(
    'elevacao-pelvica',
    'Elevação pélvica',
    'Glúteo',
    'DUMBBELL_SINGLE',
    false,
    COMPOUND_REST,
    'Costas no banco, suba o quadril até alinhar com as coxas.',
    'GLUTE_BRIDGE',
    '3x8-12',
  ),
  ex(
    'avanco-caminhando',
    'Avanço caminhando',
    'Quadríceps/Glúteo',
    'DUMBBELL_PAIR',
    true,
    COMPOUND_REST,
    'Passo longo, joelho de trás perto do chão.',
    'LUNGE',
    '3x10-12',
  ),
  ex(
    'flexora-halter',
    'Flexora com halter no banco',
    'Posterior de coxa',
    'DUMBBELL_SINGLE',
    false,
    REST,
    'De bruços, halter entre os pés, dobre até 90°.',
    'KNEE_FLEXION',
    '3x10-15',
  ),
  ex(
    'panturrilha-em-pe',
    'Panturrilha em pé unilateral',
    'Panturrilha',
    'DUMBBELL_SINGLE',
    true,
    REST,
    'Desça o calcanhar abaixo do degrau e suba na ponta.',
    'CALF',
    '4x10-15',
  ),
  ex(
    'panturrilha-sentado',
    'Panturrilha sentado',
    'Panturrilha',
    'DUMBBELL_SINGLE',
    false,
    REST,
    'Halter nos joelhos, suba os calcanhares ao máximo.',
    'CALF',
    '3x15-20',
  ),
  ex(
    'abdominal-colchonete',
    'Abdominal no colchonete',
    'Abdômen',
    'BODYWEIGHT',
    false,
    REST,
    'Tire só a parte de cima das costas do chão.',
    'CORE',
    '3x15-20',
  ),
  ex(
    'prancha',
    'Prancha',
    'Abdômen',
    'TIME',
    false,
    REST,
    'Antebraços no chão, corpo reto da cabeça aos pés.',
    'CORE',
    '3x30-60s',
  ),
];

// Workouts shared by several plans (same exercises and targets in each plan).
type WorkoutSeed = PlanSeed['workouts'][number];
type WorkoutDef = Omit<WorkoutSeed, 'suggestedWeekday'>;
const on = (w: WorkoutDef, suggestedWeekday: number): WorkoutSeed => ({ ...w, suggestedWeekday });

const PUSH_A: WorkoutDef = {
  code: 'PUSH_A',
  name: 'Push A',
  items: [
    ['supino-reto-halteres', '4x6-10'],
    ['flexao-pes-elevados', '3xF'],
    ['crucifixo-halteres', '3x10-15'],
    ['desenvolvimento-sentado', '3x8-12'],
    ['elevacao-lateral-halteres', '4x12-20'],
    ['triceps-corda', '3x10-15'],
    ['triceps-testa-halteres', '3x8-12'],
  ],
};

const PUSH_B: WorkoutDef = {
  code: 'PUSH_B',
  name: 'Push B',
  items: [
    ['desenvolvimento-sentado', '4x6-10'],
    ['supino-pegada-neutra', '3x8-12'],
    ['crucifixo-polia-baixa', '3x12-15'],
    ['elevacao-lateral-polia', '3x12-20'],
    ['triceps-frances-polia', '3x10-15'],
    ['flexao-fechada', '2xF'],
  ],
};

const PULL_A: WorkoutDef = {
  code: 'PULL_A',
  name: 'Pull A',
  items: [
    ['puxada-frontal-aberta', '4x6-10'],
    ['remada-unilateral-halter', '3x8-12'],
    ['pulldown-braco-estendido', '3x12-15'],
    ['face-pull', '3x12-15'],
    ['rosca-direta-halteres', '3x8-12'],
    ['rosca-martelo', '3x10-15'],
  ],
};

const PULL_B: WorkoutDef = {
  code: 'PULL_B',
  name: 'Pull B',
  items: [
    ['remada-baixa-polia', '4x6-10'],
    ['puxada-fechada-supinada', '3x8-12'],
    ['crucifixo-invertido', '3x12-20'],
    ['encolhimento-halteres', '3x10-15'],
    ['rosca-polia-costas', '3x10-15'],
    ['abdominal-colchonete', '3x15-20'],
  ],
};

const LEGS_FULL: WorkoutDef = {
  code: 'LOWER_FULL',
  name: 'Legs Completo',
  items: [
    ['agachamento-bulgaro', '4x8-12'],
    ['stiff-halteres', '4x8-10'],
    ['agachamento-goblet', '3x10-15'],
    ['flexora-halter', '3x10-15'],
    ['panturrilha-em-pe', '4x10-15'],
    ['prancha', '3x30-60s'],
  ],
};

const LEGS_A: WorkoutDef = {
  code: 'LEGS_A',
  name: 'Legs A',
  items: [
    ['agachamento-goblet', '4x8-15'],
    ['agachamento-bulgaro', '3x8-12'],
    ['stiff-halteres', '3x8-12'],
    ['extensao-joelho-caneleira', '3x15-20'],
    ['panturrilha-em-pe', '4x10-15'],
    ['abdominal-colchonete', '3x15-20'],
  ],
};

const LEGS_B: WorkoutDef = {
  code: 'LEGS_B',
  name: 'Legs B',
  items: [
    ['stiff-halteres', '4x6-10'],
    ['elevacao-pelvica', '3x8-12'],
    ['avanco-caminhando', '3x10-12'],
    ['flexora-halter', '3x10-15'],
    ['panturrilha-sentado', '3x15-20'],
    ['prancha', '3x30-60s'],
  ],
};

/** Auto mode: one template per category; the exercises are generated from the history. */
const AUTO_PUSH: WorkoutDef = { code: 'AUTO_PUSH', name: 'Push (Auto)', items: [] };
const AUTO_PULL: WorkoutDef = { code: 'AUTO_PULL', name: 'Pull (Auto)', items: [] };
const AUTO_LEGS: WorkoutDef = { code: 'AUTO_LEGS', name: 'Legs (Auto)', items: [] };

const UPPER: WorkoutDef = {
  code: 'UPPER',
  name: 'Superior',
  items: [
    ['supino-pegada-neutra', '3x8-12'],
    ['puxada-fechada-supinada', '3x8-12'],
    ['desenvolvimento-sentado', '3x8-12'],
    ['remada-baixa-polia', '3x8-12'],
    ['elevacao-lateral-polia', '3x12-20'],
    ['rosca-martelo', '3x10-15'],
    ['triceps-frances-polia', '3x10-15'],
    ['abdominal-colchonete', '3x15-20'],
  ],
};

/**
 * Weekdays: 1 = Monday … 7 = Sunday. Workouts removed from a plan are retired by the
 * seed (hidden from the plan, kept for history) or deleted if they were never used.
 */
export const plans: PlanSeed[] = [
  {
    code: 'PLAN_4X',
    name: '4x por semana (Push/Pull + Legs + Superior)',
    workouts: [on(PUSH_A, 1), on(PULL_A, 2), on(LEGS_FULL, 4), on(UPPER, 5)],
  },
  {
    code: 'PLAN_5X',
    name: '5x por semana (Push/Pull + Legs)',
    workouts: [on(PUSH_A, 1), on(PULL_A, 2), on(LEGS_FULL, 3), on(PUSH_B, 4), on(PULL_B, 5)],
  },
  {
    code: 'PLAN_6X',
    name: '6x por semana (Push/Pull/Legs 2x)',
    workouts: [
      on(PUSH_A, 1),
      on(PULL_A, 2),
      on(LEGS_A, 3),
      on(PUSH_B, 4),
      on(PULL_B, 5),
      on(LEGS_B, 6),
    ],
  },
  {
    // Must match AUTO_PLAN_CODE in @treino/contracts. Weekday 0 = not tied to the calendar.
    code: 'PLAN_AUTO',
    name: 'Auto (o app monta o treino do dia)',
    workouts: [on(AUTO_PUSH, 0), on(AUTO_PULL, 0), on(AUTO_LEGS, 0)],
  },
];

export type ParsedTarget =
  | { sets: number; targetType: 'REPS_RANGE'; targetMin: number; targetMax: number }
  | { sets: number; targetType: 'NEAR_FAILURE'; targetMin: null; targetMax: null }
  | { sets: number; targetType: 'TIME_RANGE'; targetMin: number; targetMax: number };

export function parseTarget(notation: string): ParsedTarget {
  const failure = /^(\d+)xF$/.exec(notation);
  if (failure) {
    return {
      sets: Number(failure[1]),
      targetType: 'NEAR_FAILURE',
      targetMin: null,
      targetMax: null,
    };
  }
  const range = /^(\d+)x(\d+)-(\d+)(s?)$/.exec(notation);
  if (!range) throw new Error(`Invalid target notation: ${notation}`);
  const [, sets, min, max, s] = range;
  return {
    sets: Number(sets),
    targetType: s ? 'TIME_RANGE' : 'REPS_RANGE',
    targetMin: Number(min),
    targetMax: Number(max),
  };
}
