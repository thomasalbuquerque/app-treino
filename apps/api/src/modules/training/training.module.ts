import { Module } from '@nestjs/common';
import {
  USER_PROGRAM_REPOSITORY,
  WORKOUT_SESSION_REPOSITORY,
  WORKOUT_SKIP_REPOSITORY,
} from './domain/index.js';
import { PLAN_CATALOG, TRAINING_QUERIES, USER_TIMEZONE_PROVIDER } from './application/ports.js';
import { ProgramProvisioner } from './application/program-provisioner.js';
import { SessionViewBuilder } from './application/session-view.builder.js';
import {
  DiscardSession,
  FinishSession,
  GetCurrentSession,
  GetExerciseHistory,
  GetHomeOverview,
  GetLastPerformance,
  GetSessionDetail,
  ListSessionHistory,
  SaveExerciseLog,
  SkipNextWorkout,
  StartSession,
  SwitchPlan,
} from './application/use-cases/index.js';
import { PrismaPlanCatalog } from './infrastructure/prisma-plan-catalog.js';
import {
  PrismaUserProgramRepository,
  PrismaWorkoutSessionRepository,
  PrismaWorkoutSkipRepository,
} from './infrastructure/prisma-repositories.js';
import {
  PrismaTrainingQueries,
  PrismaUserTimezoneProvider,
} from './infrastructure/prisma-training.queries.js';
import { ProgramOnboarding } from './infrastructure/program-onboarding.js';
import {
  ExerciseHistoryController,
  ProgramController,
  SessionsController,
} from './presentation/training.controllers.js';

@Module({
  controllers: [ProgramController, SessionsController, ExerciseHistoryController],
  providers: [
    { provide: USER_PROGRAM_REPOSITORY, useClass: PrismaUserProgramRepository },
    { provide: WORKOUT_SESSION_REPOSITORY, useClass: PrismaWorkoutSessionRepository },
    { provide: WORKOUT_SKIP_REPOSITORY, useClass: PrismaWorkoutSkipRepository },
    { provide: PLAN_CATALOG, useClass: PrismaPlanCatalog },
    { provide: TRAINING_QUERIES, useClass: PrismaTrainingQueries },
    { provide: USER_TIMEZONE_PROVIDER, useClass: PrismaUserTimezoneProvider },
    ProgramProvisioner,
    SessionViewBuilder,
    ProgramOnboarding,
    GetHomeOverview,
    SwitchPlan,
    SkipNextWorkout,
    StartSession,
    GetCurrentSession,
    GetSessionDetail,
    SaveExerciseLog,
    FinishSession,
    DiscardSession,
    ListSessionHistory,
    GetExerciseHistory,
    GetLastPerformance,
  ],
  exports: [ProgramOnboarding],
})
export class TrainingModule {}
