import { describe, expect, it } from 'vitest';
import {
  CannotFinishEmptySessionError,
  InvalidFinishTimeError,
  SessionAlreadyInProgressError,
  SessionNotWritableError,
} from '../errors.js';
import { WorkoutSession } from '../workout-session.aggregate.js';
import { LOG_IDS, SESSION_ID, TEMPLATE } from './fixtures.js';

const startedAt = new Date('2026-12-07T21:00:00Z');
const later = new Date('2026-12-07T22:00:00Z');

function start(hasOther = false) {
  return WorkoutSession.start({
    id: SESSION_ID,
    userId: 'u1',
    template: TEMPLATE,
    startedAt,
    exerciseLogIds: LOG_IDS,
    hasOtherSessionInProgress: hasOther,
  });
}

const doneSet = { setNumber: 1, loadKg: 16, reps: 10, durationSeconds: null, completed: true };

describe('WorkoutSession', () => {
  it('rule 11: cannot start when another session is in progress', () => {
    expect(() => start(true)).toThrow(SessionAlreadyInProgressError);
  });

  it('rule 12/13: uses client ids and snapshots each template item target', () => {
    const s = start();
    expect(s.id).toBe(SESSION_ID);
    expect(s.status).toBe('IN_PROGRESS');
    expect(s.exerciseLogs.map((l) => l.id)).toEqual(LOG_IDS);
    const first = s.exerciseLogs[0]!;
    expect(first.target.toJSON()).toEqual({
      sets: 4,
      type: 'REPS_RANGE',
      min: 6,
      max: 10,
      restSeconds: 150,
    });
    expect(first.status).toBe('PENDING');
    expect(s.workoutName).toBe('Superior A');
  });

  it('rule 13: snapshot is independent from later template changes', () => {
    const template = structuredClone(TEMPLATE);
    const s = WorkoutSession.start({
      id: SESSION_ID,
      userId: 'u1',
      template,
      startedAt,
      hasOtherSessionInProgress: false,
    });
    template.items[0]!.sets = 10;
    expect(s.exerciseLogs[0]!.target.sets).toBe(4);
  });

  it('rejects a non-uuid session id', () => {
    expect(() =>
      WorkoutSession.start({
        id: 'abc',
        userId: 'u1',
        template: TEMPLATE,
        startedAt,
        hasOtherSessionInProgress: false,
      }),
    ).toThrow();
  });

  it('rule 14: saving a log replaces its sets and sets completedAt when DONE', () => {
    const s = start();
    s.saveExerciseLog(LOG_IDS[0]!, { status: 'PENDING', sets: [doneSet] }, later);
    s.saveExerciseLog(
      LOG_IDS[0]!,
      { status: 'DONE', sets: [doneSet, { ...doneSet, setNumber: 2 }] },
      later,
    );
    const log = s.findLog(LOG_IDS[0]!)!;
    expect(log.sets).toHaveLength(2);
    expect(log.status).toBe('DONE');
    expect(log.completedAt).toEqual(later);
  });

  it('rule 14: completed sessions remain editable', () => {
    const s = start();
    s.saveExerciseLog(LOG_IDS[0]!, { status: 'DONE', sets: [doneSet] }, later);
    s.finish(later);
    s.saveExerciseLog(
      LOG_IDS[0]!,
      { status: 'DONE', sets: [{ ...doneSet, loadKg: 18 }] },
      new Date(),
    );
    expect(s.findLog(LOG_IDS[0]!)!.sets[0]!.load?.kg).toBe(18);
  });

  it('rule 14: discarded sessions reject writes', () => {
    const s = start();
    s.discard();
    expect(() =>
      s.saveExerciseLog(LOG_IDS[0]!, { status: 'DONE', sets: [doneSet] }, later),
    ).toThrow(SessionNotWritableError);
  });

  it('rule 15: cannot finish without a completed set', () => {
    const s = start();
    s.saveExerciseLog(
      LOG_IDS[0]!,
      { status: 'PENDING', sets: [{ ...doneSet, completed: false }] },
      later,
    );
    expect(() => s.finish(later)).toThrow(CannotFinishEmptySessionError);
  });

  it('rule 15: exercises without completed sets become SKIPPED on finish', () => {
    const s = start();
    s.saveExerciseLog(LOG_IDS[0]!, { status: 'PENDING', sets: [doneSet] }, later);
    s.finish(later);
    expect(s.status).toBe('COMPLETED');
    expect(s.exerciseLogs.map((l) => l.status)).toEqual(['DONE', 'SKIPPED', 'SKIPPED']);
    expect(s.exerciseLogs[0]!.completedAt).toEqual(later);
  });

  it('rule 16: finishedAt cannot be before startedAt', () => {
    const s = start();
    s.saveExerciseLog(LOG_IDS[0]!, { status: 'DONE', sets: [doneSet] }, later);
    expect(() => s.finish(new Date('2026-12-07T20:00:00Z'))).toThrow(InvalidFinishTimeError);
  });

  it('finish and discard are idempotent', () => {
    const s = start();
    s.saveExerciseLog(LOG_IDS[0]!, { status: 'DONE', sets: [doneSet] }, later);
    expect(s.finish(later).alreadyFinished).toBe(false);
    expect(s.finish(later).alreadyFinished).toBe(true);

    const d = start();
    expect(d.discard().alreadyDiscarded).toBe(false);
    expect(d.discard().alreadyDiscarded).toBe(true);
  });

  it('cannot discard a completed session', () => {
    const s = start();
    s.saveExerciseLog(LOG_IDS[0]!, { status: 'DONE', sets: [doneSet] }, later);
    s.finish(later);
    expect(() => s.discard()).toThrow(SessionNotWritableError);
  });

  it('rejects duplicated set numbers and invalid loads', () => {
    const s = start();
    expect(() =>
      s.saveExerciseLog(LOG_IDS[0]!, { status: 'DONE', sets: [doneSet, doneSet] }, later),
    ).toThrow();
    expect(() =>
      s.saveExerciseLog(
        LOG_IDS[0]!,
        { status: 'DONE', sets: [{ ...doneSet, loadKg: 2.555 }] },
        later,
      ),
    ).toThrow();
  });

  it('reports progress', () => {
    const s = start();
    s.saveExerciseLog(LOG_IDS[0]!, { status: 'DONE', sets: [doneSet] }, later);
    expect(s.progress()).toEqual({ done: 1, total: 3 });
  });
});
