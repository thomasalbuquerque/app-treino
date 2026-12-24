import type { SessionItemDto, SetDto } from '@treino/contracts';

export type LocalSet = SetDto;

export interface LocalSession {
  id: string;
  planId: string;
  workoutTemplateId: string;
  workoutName: string;
  status: 'IN_PROGRESS' | 'COMPLETED' | 'DISCARDED';
  startedAt: string;
  finishedAt: string | null;
  items: SessionItemDto[];
  updatedAt: number;
  /** Started offline: the server hasn't sent the "last time" data yet. */
  awaitingHistory?: boolean;
}
