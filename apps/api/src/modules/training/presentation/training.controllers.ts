import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ExerciseHistoryQuery,
  FinishSessionRequest,
  HistoryQuery,
  SaveExerciseLogRequest,
  SkipWorkoutRequest,
  StartSessionRequest,
  SwitchPlanRequest,
  type ExerciseHistoryResponse,
  type HistoryResponse,
  type HomeResponse,
  type SaveExerciseLogResponse,
  type SessionDto,
} from '@treino/contracts';
import { CurrentUserId, zod } from '../../../shared/presentation/index.js';
import {
  DiscardSession,
  FinishSession,
  GetCurrentSession,
  GetExerciseHistory,
  GetHomeOverview,
  GetSessionDetail,
  ListSessionHistory,
  SaveExerciseLog,
  SkipNextWorkout,
  StartSession,
  SwitchPlan,
} from '../application/use-cases/index.js';

const uuid = new ParseUUIDPipe({ version: '4' });

@Controller()
export class ProgramController {
  constructor(
    private readonly home: GetHomeOverview,
    private readonly switchPlan: SwitchPlan,
    private readonly skip: SkipNextWorkout,
  ) {}

  @Get('home')
  getHome(@CurrentUserId() userId: string): Promise<HomeResponse> {
    return this.home.execute(userId);
  }

  @Put('program/plan')
  async putPlan(
    @CurrentUserId() userId: string,
    @Body(zod(SwitchPlanRequest)) body: SwitchPlanRequest,
  ): Promise<HomeResponse> {
    await this.switchPlan.execute(userId, body);
    return this.home.execute(userId);
  }

  @Post('program/skip')
  @HttpCode(200)
  async postSkip(
    @CurrentUserId() userId: string,
    @Body(zod(SkipWorkoutRequest)) body: SkipWorkoutRequest,
  ): Promise<HomeResponse> {
    await this.skip.execute(userId, body);
    return this.home.execute(userId);
  }
}

@Controller('sessions')
export class SessionsController {
  constructor(
    private readonly start: StartSession,
    private readonly current: GetCurrentSession,
    private readonly detail: GetSessionDetail,
    private readonly saveLog: SaveExerciseLog,
    private readonly finish: FinishSession,
    private readonly discard: DiscardSession,
    private readonly history: ListSessionHistory,
  ) {}

  @Post()
  @HttpCode(200)
  create(
    @CurrentUserId() userId: string,
    @Body(zod(StartSessionRequest)) body: StartSessionRequest,
  ): Promise<SessionDto> {
    return this.start.execute(userId, body);
  }

  @Get()
  list(
    @CurrentUserId() userId: string,
    @Query(zod(HistoryQuery)) query: HistoryQuery,
  ): Promise<HistoryResponse> {
    return this.history.execute(userId, query);
  }

  @Get('current')
  getCurrent(@CurrentUserId() userId: string): Promise<SessionDto> {
    return this.current.execute(userId);
  }

  @Get(':id')
  get(@CurrentUserId() userId: string, @Param('id', uuid) id: string): Promise<SessionDto> {
    return this.detail.execute(userId, id);
  }

  @Put(':id/exercise-logs/:exerciseLogId')
  putLog(
    @CurrentUserId() userId: string,
    @Param('id', uuid) id: string,
    @Param('exerciseLogId', uuid) exerciseLogId: string,
    @Body(zod(SaveExerciseLogRequest)) body: SaveExerciseLogRequest,
  ): Promise<SaveExerciseLogResponse> {
    return this.saveLog.execute(userId, id, exerciseLogId, body);
  }

  @Post(':id/finish')
  @HttpCode(200)
  postFinish(
    @CurrentUserId() userId: string,
    @Param('id', uuid) id: string,
    @Body(zod(FinishSessionRequest)) body: FinishSessionRequest,
  ): Promise<SessionDto> {
    return this.finish.execute(userId, id, new Date(body.finishedAt));
  }

  @Post(':id/discard')
  @HttpCode(204)
  async postDiscard(@CurrentUserId() userId: string, @Param('id', uuid) id: string): Promise<void> {
    await this.discard.execute(userId, id);
  }
}

@Controller('exercises')
export class ExerciseHistoryController {
  constructor(private readonly exerciseHistory: GetExerciseHistory) {}

  @Get(':slug/history')
  get(
    @CurrentUserId() userId: string,
    @Param('slug') slug: string,
    @Query(zod(ExerciseHistoryQuery)) query: { limit: number },
  ): Promise<ExerciseHistoryResponse> {
    return this.exerciseHistory.execute(userId, slug, query.limit);
  }
}
