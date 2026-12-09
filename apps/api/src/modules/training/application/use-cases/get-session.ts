import { Inject, Injectable } from '@nestjs/common';
import type { SessionDto } from '@treino/contracts';
import { NotFoundError } from '../../../../shared/domain/index.js';
import { WORKOUT_SESSION_REPOSITORY, type WorkoutSessionRepository } from '../../domain/index.js';
import { SessionViewBuilder } from '../session-view.builder.js';

@Injectable()
export class GetCurrentSession {
  constructor(
    @Inject(WORKOUT_SESSION_REPOSITORY) private readonly sessions: WorkoutSessionRepository,
    private readonly views: SessionViewBuilder,
  ) {}

  async execute(userId: string): Promise<SessionDto> {
    const session = await this.sessions.findInProgressByUser(userId);
    if (!session) throw new NotFoundError('Treino em andamento');
    return this.views.build(session);
  }
}

@Injectable()
export class GetSessionDetail {
  constructor(
    @Inject(WORKOUT_SESSION_REPOSITORY) private readonly sessions: WorkoutSessionRepository,
    private readonly views: SessionViewBuilder,
  ) {}

  async execute(userId: string, sessionId: string): Promise<SessionDto> {
    const session = await this.sessions.findById(sessionId);
    if (!session || session.userId !== userId) throw new NotFoundError('Treino');
    return this.views.build(session);
  }
}
