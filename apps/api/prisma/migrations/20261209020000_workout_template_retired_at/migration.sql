-- Workouts removed from a plan keep their row (sessions and skips reference them) but are hidden.
ALTER TABLE "WorkoutTemplate" ADD COLUMN "retiredAt" TIMESTAMP(3);
