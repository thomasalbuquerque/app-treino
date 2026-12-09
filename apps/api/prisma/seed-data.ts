/**
 * Seed data: exercise catalog and workout plans.
 * To add a new plan (e.g. PLAN_6X), append an entry to `plans` and run `pnpm db:seed`.
 * Target notation: "4x8-12" (REPS_RANGE), "3xF" (NEAR_FAILURE), "3x30-60s" (TIME_RANGE).
 */
export type LoadTypeSeed =
  'DUMBBELL_PAIR' | 'DUMBBELL_SINGLE' | 'CABLE' | 'ANKLE_WEIGHT' | 'BODYWEIGHT' | 'TIME';

export interface ExerciseSeed {
  slug: string;
  name: string;
  muscleGroup: string;
  loadType: LoadTypeSeed;
  isUnilateral: boolean;
  defaultRestSeconds: number;
  cue: string;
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
): ExerciseSeed => ({ slug, name, muscleGroup, loadType, isUnilateral, defaultRestSeconds, cue });

export const exercises: ExerciseSeed[] = [
  ex(
    'supino-reto-halteres',
    'Supino reto com halteres',
    'Peito',
    'DUMBBELL_PAIR',
    false,
    150,
    'Desça até o peito, cotovelos a ~45° do tronco.',
  ),
  ex(
    'supino-pegada-neutra',
    'Supino reto pegada neutra',
    'Peito',
    'DUMBBELL_PAIR',
    false,
    150,
    'Palmas viradas uma para a outra, cotovelos perto do corpo.',
  ),
  ex(
    'flexao-pes-elevados',
    'Flexão com pés elevados',
    'Peito',
    'BODYWEIGHT',
    false,
    90,
    'Pés no banco, corpo reto, peito perto do chão.',
  ),
  ex(
    'flexao-fechada',
    'Flexão fechada',
    'Tríceps',
    'BODYWEIGHT',
    false,
    90,
    'Mãos juntas sob o peito, cotovelos colados.',
  ),
  ex(
    'crucifixo-halteres',
    'Crucifixo com halteres',
    'Peito',
    'DUMBBELL_PAIR',
    false,
    75,
    'Abra em arco com cotovelos levemente dobrados.',
  ),
  ex(
    'crucifixo-polia-baixa',
    'Crucifixo unilateral na polia baixa',
    'Peito',
    'CABLE',
    true,
    75,
    'De baixo para cima, mão termina na frente do peito.',
  ),
  ex(
    'puxada-frontal-aberta',
    'Puxada frontal pegada aberta',
    'Costas',
    'CABLE',
    false,
    150,
    'Barra até o peito, cotovelos para baixo e para trás.',
  ),
  ex(
    'puxada-fechada-supinada',
    'Puxada pegada fechada supinada',
    'Costas',
    'CABLE',
    false,
    150,
    'Palmas para você, cotovelos perto do corpo.',
  ),
  ex(
    'remada-baixa-polia',
    'Remada baixa na polia',
    'Costas',
    'CABLE',
    false,
    150,
    'Puxe até a barriga, junte as escápulas.',
  ),
  ex(
    'remada-unilateral-halter',
    'Remada unilateral com halter',
    'Costas',
    'DUMBBELL_SINGLE',
    true,
    150,
    'Costas retas, puxe o halter até o quadril.',
  ),
  ex(
    'pulldown-braco-estendido',
    'Pulldown com braço estendido',
    'Costas',
    'CABLE',
    false,
    75,
    'Braços retos o tempo todo, desça até as coxas.',
  ),
  ex(
    'face-pull',
    'Face pull',
    'Ombro posterior',
    'CABLE',
    false,
    75,
    'Corda até o rosto, cotovelos altos e abertos.',
  ),
  ex(
    'crucifixo-invertido',
    'Crucifixo invertido',
    'Ombro posterior',
    'DUMBBELL_PAIR',
    false,
    75,
    'De bruços no banco, abra os braços até a altura dos ombros.',
  ),
  ex(
    'encolhimento-halteres',
    'Encolhimento com halteres',
    'Trapézio',
    'DUMBBELL_PAIR',
    false,
    75,
    'Suba os ombros em direção às orelhas, braços retos.',
  ),
  ex(
    'desenvolvimento-sentado',
    'Desenvolvimento com halteres sentado',
    'Ombro',
    'DUMBBELL_PAIR',
    false,
    150,
    'Empurre acima da cabeça sem travar os cotovelos.',
  ),
  ex(
    'elevacao-lateral-halteres',
    'Elevação lateral com halteres',
    'Ombro',
    'DUMBBELL_PAIR',
    false,
    75,
    'Suba até a altura dos ombros, formando um T.',
  ),
  ex(
    'elevacao-lateral-polia',
    'Elevação lateral unilateral na polia',
    'Ombro',
    'CABLE',
    true,
    75,
    'Cabo cruzando na frente do corpo, suba até o ombro.',
  ),
  ex(
    'rosca-direta-halteres',
    'Rosca direta com halteres',
    'Bíceps',
    'DUMBBELL_PAIR',
    false,
    75,
    'Cotovelos fixos ao lado do corpo.',
  ),
  ex(
    'rosca-martelo',
    'Rosca martelo',
    'Bíceps',
    'DUMBBELL_PAIR',
    false,
    75,
    'Palmas viradas uma para a outra o tempo todo.',
  ),
  ex(
    'rosca-polia-costas',
    'Rosca na polia de costas',
    'Bíceps',
    'CABLE',
    true,
    75,
    'De costas para a polia, cotovelo atrás do corpo.',
  ),
  ex(
    'triceps-corda',
    'Tríceps corda na polia alta',
    'Tríceps',
    'CABLE',
    false,
    75,
    'Cotovelos colados, abra a corda embaixo.',
  ),
  ex(
    'triceps-frances-polia',
    'Tríceps francês na polia',
    'Tríceps',
    'CABLE',
    false,
    75,
    'De costas para a polia, estenda os braços à frente da cabeça.',
  ),
  ex(
    'triceps-testa-halteres',
    'Tríceps testa com halteres',
    'Tríceps',
    'DUMBBELL_PAIR',
    false,
    75,
    'Só o cotovelo dobra, halteres ao lado da cabeça.',
  ),
  ex(
    'agachamento-goblet',
    'Agachamento goblet',
    'Quadríceps',
    'DUMBBELL_SINGLE',
    false,
    150,
    'Halter no peito, tronco ereto, desça fundo.',
  ),
  ex(
    'agachamento-bulgaro',
    'Agachamento búlgaro',
    'Quadríceps',
    'DUMBBELL_PAIR',
    true,
    150,
    'Pé de trás no banco, desça reto.',
  ),
  ex(
    'stiff-halteres',
    'Stiff com halteres',
    'Posterior de coxa',
    'DUMBBELL_PAIR',
    false,
    150,
    'Quadril para trás, costas retas, halteres perto das pernas.',
  ),
  ex(
    'extensao-joelho-caneleira',
    'Extensão de joelho com caneleira',
    'Quadríceps',
    'ANKLE_WEIGHT',
    true,
    75,
    'Sentado no banco, estenda a perna até ficar reta.',
  ),
  ex(
    'elevacao-pelvica',
    'Elevação pélvica',
    'Glúteo',
    'DUMBBELL_SINGLE',
    false,
    150,
    'Costas no banco, suba o quadril até alinhar com as coxas.',
  ),
  ex(
    'avanco-caminhando',
    'Avanço caminhando',
    'Quadríceps/Glúteo',
    'DUMBBELL_PAIR',
    true,
    150,
    'Passo longo, joelho de trás perto do chão.',
  ),
  ex(
    'flexora-halter',
    'Flexora com halter no banco',
    'Posterior de coxa',
    'DUMBBELL_SINGLE',
    false,
    75,
    'De bruços, halter entre os pés, dobre até 90°.',
  ),
  ex(
    'panturrilha-em-pe',
    'Panturrilha em pé unilateral',
    'Panturrilha',
    'DUMBBELL_SINGLE',
    true,
    75,
    'Desça o calcanhar abaixo do degrau e suba na ponta.',
  ),
  ex(
    'panturrilha-sentado',
    'Panturrilha sentado',
    'Panturrilha',
    'DUMBBELL_SINGLE',
    false,
    75,
    'Halter nos joelhos, suba os calcanhares ao máximo.',
  ),
  ex(
    'abdominal-colchonete',
    'Abdominal no colchonete',
    'Abdômen',
    'BODYWEIGHT',
    false,
    75,
    'Tire só a parte de cima das costas do chão.',
  ),
  ex(
    'prancha',
    'Prancha',
    'Abdômen',
    'TIME',
    false,
    60,
    'Antebraços no chão, corpo reto da cabeça aos pés.',
  ),
];

export const plans: PlanSeed[] = [
  {
    code: 'PLAN_4X',
    name: '4x por semana (Superior/Inferior)',
    workouts: [
      {
        code: 'UPPER_A',
        name: 'Superior A',
        suggestedWeekday: 1,
        items: [
          ['supino-reto-halteres', '4x6-10'],
          ['remada-baixa-polia', '4x8-12'],
          ['flexao-pes-elevados', '3xF'],
          ['puxada-frontal-aberta', '3x8-12'],
          ['elevacao-lateral-halteres', '3x12-20'],
          ['rosca-direta-halteres', '3x8-12'],
          ['triceps-corda', '3x10-15'],
        ],
      },
      {
        code: 'LOWER_A',
        name: 'Inferior A',
        suggestedWeekday: 2,
        items: [
          ['agachamento-goblet', '4x8-15'],
          ['agachamento-bulgaro', '3x8-12'],
          ['stiff-halteres', '3x8-12'],
          ['extensao-joelho-caneleira', '3x15-20'],
          ['panturrilha-em-pe', '4x10-15'],
          ['abdominal-colchonete', '3x15-20'],
        ],
      },
      {
        code: 'UPPER_B',
        name: 'Superior B',
        suggestedWeekday: 4,
        items: [
          ['puxada-fechada-supinada', '4x6-10'],
          ['desenvolvimento-sentado', '4x8-12'],
          ['remada-unilateral-halter', '3x8-12'],
          ['crucifixo-halteres', '3x10-15'],
          ['face-pull', '3x12-15'],
          ['rosca-martelo', '3x10-15'],
          ['triceps-frances-polia', '3x10-15'],
        ],
      },
      {
        code: 'LOWER_B',
        name: 'Inferior B',
        suggestedWeekday: 5,
        items: [
          ['stiff-halteres', '4x6-10'],
          ['elevacao-pelvica', '3x8-12'],
          ['avanco-caminhando', '3x10-12'],
          ['flexora-halter', '3x10-15'],
          ['panturrilha-sentado', '3x15-20'],
          ['prancha', '3x30-60s'],
        ],
      },
    ],
  },
  {
    code: 'PLAN_5X',
    name: '5x por semana (Empurrar/Puxar + Inferior)',
    workouts: [
      {
        code: 'PUSH_A',
        name: 'Empurrar A',
        suggestedWeekday: 1,
        items: [
          ['supino-reto-halteres', '4x6-10'],
          ['flexao-pes-elevados', '3xF'],
          ['crucifixo-halteres', '3x10-15'],
          ['desenvolvimento-sentado', '3x8-12'],
          ['elevacao-lateral-halteres', '4x12-20'],
          ['triceps-corda', '3x10-15'],
          ['triceps-testa-halteres', '3x8-12'],
        ],
      },
      {
        code: 'PULL_A',
        name: 'Puxar A',
        suggestedWeekday: 2,
        items: [
          ['puxada-frontal-aberta', '4x6-10'],
          ['remada-unilateral-halter', '3x8-12'],
          ['pulldown-braco-estendido', '3x12-15'],
          ['face-pull', '3x12-15'],
          ['rosca-direta-halteres', '3x8-12'],
          ['rosca-martelo', '3x10-15'],
        ],
      },
      {
        code: 'LOWER_FULL',
        name: 'Inferior completo',
        suggestedWeekday: 3,
        items: [
          ['agachamento-bulgaro', '4x8-12'],
          ['stiff-halteres', '4x8-10'],
          ['agachamento-goblet', '3x10-15'],
          ['flexora-halter', '3x10-15'],
          ['panturrilha-em-pe', '4x10-15'],
          ['prancha', '3x30-60s'],
        ],
      },
      {
        code: 'PUSH_B',
        name: 'Empurrar B',
        suggestedWeekday: 4,
        items: [
          ['desenvolvimento-sentado', '4x6-10'],
          ['supino-pegada-neutra', '3x8-12'],
          ['crucifixo-polia-baixa', '3x12-15'],
          ['elevacao-lateral-polia', '3x12-20'],
          ['triceps-frances-polia', '3x10-15'],
          ['flexao-fechada', '2xF'],
        ],
      },
      {
        code: 'PULL_B',
        name: 'Puxar B',
        suggestedWeekday: 5,
        items: [
          ['remada-baixa-polia', '4x6-10'],
          ['puxada-fechada-supinada', '3x8-12'],
          ['crucifixo-invertido', '3x12-20'],
          ['encolhimento-halteres', '3x10-15'],
          ['rosca-polia-costas', '3x10-15'],
          ['abdominal-colchonete', '3x15-20'],
        ],
      },
    ],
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
