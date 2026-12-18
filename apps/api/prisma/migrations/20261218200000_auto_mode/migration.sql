-- Auto mode: each exercise gets a movement pattern (Push/Pull/Legs/Core + slot) and a default
-- prescription. The data below mirrors prisma/seed-data.ts so production works without a re-seed.
CREATE TYPE "MovementPattern" AS ENUM ('HORIZONTAL_PRESS', 'VERTICAL_PRESS', 'CHEST_FLY', 'LATERAL_RAISE', 'TRICEPS', 'VERTICAL_PULL', 'HORIZONTAL_PULL', 'LAT_ISOLATION', 'REAR_DELT', 'SHRUG', 'BICEPS', 'SQUAT', 'LUNGE', 'HINGE', 'GLUTE_BRIDGE', 'KNEE_EXTENSION', 'KNEE_FLEXION', 'CALF', 'CORE');

ALTER TABLE "Exercise" ADD COLUMN "pattern" "MovementPattern",
ADD COLUMN "autoSets" INTEGER,
ADD COLUMN "autoTargetType" "TargetType",
ADD COLUMN "autoTargetMin" INTEGER,
ADD COLUMN "autoTargetMax" INTEGER;

UPDATE "Exercise" AS e SET
  "pattern" = v.pattern::"MovementPattern",
  "autoSets" = v.sets,
  "autoTargetType" = v.target_type::"TargetType",
  "autoTargetMin" = v.target_min,
  "autoTargetMax" = v.target_max
FROM (VALUES
  ('supino-reto-halteres', 'HORIZONTAL_PRESS', 4, 'REPS_RANGE', 6::INTEGER, 10::INTEGER),
  ('supino-pegada-neutra', 'HORIZONTAL_PRESS', 4, 'REPS_RANGE', 8::INTEGER, 12::INTEGER),
  ('flexao-pes-elevados', 'HORIZONTAL_PRESS', 3, 'NEAR_FAILURE', NULL::INTEGER, NULL::INTEGER),
  ('flexao-fechada', 'TRICEPS', 2, 'NEAR_FAILURE', NULL::INTEGER, NULL::INTEGER),
  ('crucifixo-halteres', 'CHEST_FLY', 3, 'REPS_RANGE', 10::INTEGER, 15::INTEGER),
  ('crucifixo-polia-baixa', 'CHEST_FLY', 3, 'REPS_RANGE', 12::INTEGER, 15::INTEGER),
  ('puxada-frontal-aberta', 'VERTICAL_PULL', 4, 'REPS_RANGE', 6::INTEGER, 10::INTEGER),
  ('puxada-fechada-supinada', 'VERTICAL_PULL', 4, 'REPS_RANGE', 8::INTEGER, 12::INTEGER),
  ('remada-baixa-polia', 'HORIZONTAL_PULL', 3, 'REPS_RANGE', 8::INTEGER, 12::INTEGER),
  ('remada-unilateral-halter', 'HORIZONTAL_PULL', 3, 'REPS_RANGE', 8::INTEGER, 12::INTEGER),
  ('pulldown-braco-estendido', 'LAT_ISOLATION', 3, 'REPS_RANGE', 12::INTEGER, 15::INTEGER),
  ('face-pull', 'REAR_DELT', 3, 'REPS_RANGE', 12::INTEGER, 15::INTEGER),
  ('crucifixo-invertido', 'REAR_DELT', 3, 'REPS_RANGE', 12::INTEGER, 20::INTEGER),
  ('encolhimento-halteres', 'SHRUG', 3, 'REPS_RANGE', 10::INTEGER, 15::INTEGER),
  ('desenvolvimento-sentado', 'VERTICAL_PRESS', 3, 'REPS_RANGE', 8::INTEGER, 12::INTEGER),
  ('elevacao-lateral-halteres', 'LATERAL_RAISE', 4, 'REPS_RANGE', 12::INTEGER, 20::INTEGER),
  ('elevacao-lateral-polia', 'LATERAL_RAISE', 3, 'REPS_RANGE', 12::INTEGER, 20::INTEGER),
  ('rosca-direta-halteres', 'BICEPS', 3, 'REPS_RANGE', 8::INTEGER, 12::INTEGER),
  ('rosca-martelo', 'BICEPS', 3, 'REPS_RANGE', 10::INTEGER, 15::INTEGER),
  ('rosca-polia-costas', 'BICEPS', 3, 'REPS_RANGE', 10::INTEGER, 15::INTEGER),
  ('triceps-corda', 'TRICEPS', 3, 'REPS_RANGE', 10::INTEGER, 15::INTEGER),
  ('triceps-frances-polia', 'TRICEPS', 3, 'REPS_RANGE', 10::INTEGER, 15::INTEGER),
  ('triceps-testa-halteres', 'TRICEPS', 3, 'REPS_RANGE', 8::INTEGER, 12::INTEGER),
  ('agachamento-goblet', 'SQUAT', 4, 'REPS_RANGE', 8::INTEGER, 15::INTEGER),
  ('agachamento-bulgaro', 'LUNGE', 4, 'REPS_RANGE', 8::INTEGER, 12::INTEGER),
  ('stiff-halteres', 'HINGE', 4, 'REPS_RANGE', 8::INTEGER, 10::INTEGER),
  ('extensao-joelho-caneleira', 'KNEE_EXTENSION', 3, 'REPS_RANGE', 15::INTEGER, 20::INTEGER),
  ('elevacao-pelvica', 'GLUTE_BRIDGE', 3, 'REPS_RANGE', 8::INTEGER, 12::INTEGER),
  ('avanco-caminhando', 'LUNGE', 3, 'REPS_RANGE', 10::INTEGER, 12::INTEGER),
  ('flexora-halter', 'KNEE_FLEXION', 3, 'REPS_RANGE', 10::INTEGER, 15::INTEGER),
  ('panturrilha-em-pe', 'CALF', 4, 'REPS_RANGE', 10::INTEGER, 15::INTEGER),
  ('panturrilha-sentado', 'CALF', 3, 'REPS_RANGE', 15::INTEGER, 20::INTEGER),
  ('abdominal-colchonete', 'CORE', 3, 'REPS_RANGE', 15::INTEGER, 20::INTEGER),
  ('prancha', 'CORE', 3, 'TIME_RANGE', 30::INTEGER, 60::INTEGER)
) AS v(slug, pattern, sets, target_type, target_min, target_max)
WHERE e."slug" = v.slug;

-- Auto templates are not tied to a weekday (0).
ALTER TABLE "WorkoutTemplate" DROP CONSTRAINT "weekday_range";
ALTER TABLE "WorkoutTemplate" ADD CONSTRAINT "weekday_range"
  CHECK ("suggestedWeekday" BETWEEN 0 AND 7);

-- The Auto plan: one template per category, without fixed items (must match seed-data.ts).
INSERT INTO "WorkoutPlan" ("id", "code", "name")
VALUES (gen_random_uuid(), 'PLAN_AUTO', 'Auto (o app monta o treino do dia)')
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "WorkoutTemplate" ("id", "planId", "code", "name", "position", "suggestedWeekday")
SELECT gen_random_uuid(), p."id", t.code, t.name, t.position, 0
FROM "WorkoutPlan" p
CROSS JOIN (VALUES
  ('AUTO_PUSH', 'Push (Auto)', 0),
  ('AUTO_PULL', 'Pull (Auto)', 1),
  ('AUTO_LEGS', 'Legs (Auto)', 2)
) AS t(code, name, position)
WHERE p."code" = 'PLAN_AUTO'
ON CONFLICT ("planId", "code") DO NOTHING;
