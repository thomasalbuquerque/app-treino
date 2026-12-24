-- Shorter rests: 80 s for the compound lifts (were 150 s) and 50 s for every other exercise.
-- Mirrors prisma/seed-data.ts so production works without a re-seed. Past and in-progress
-- sessions keep the rest they were started with (ExerciseLog has its own snapshot).
UPDATE "Exercise"
SET "defaultRestSeconds" = CASE WHEN "defaultRestSeconds" >= 150 THEN 80 ELSE 50 END;

UPDATE "WorkoutTemplateItem" AS i
SET "restSeconds" = e."defaultRestSeconds"
FROM "Exercise" AS e
WHERE e."id" = i."exerciseId";
