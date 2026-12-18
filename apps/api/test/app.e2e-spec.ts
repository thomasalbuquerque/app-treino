import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { HomeResponse, SessionDto } from '@treino/contracts';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/bootstrap.js';

let app: INestApplication;
let server: Parameters<typeof request>[0];

const email = `e2e-${Date.now()}@teste.com`;
const password = 'senha-super-secreta';

function cookiesOf(res: request.Response): string[] {
  const raw = res.headers['set-cookie'] as unknown;
  return Array.isArray(raw) ? (raw as string[]) : raw ? [String(raw)] : [];
}

/** Keeps cookies like a browser would. */
class Agent {
  jar = new Map<string, string>();
  store(res: request.Response) {
    for (const c of cookiesOf(res)) {
      const [pair] = c.split(';');
      const [name, ...v] = pair!.split('=');
      const value = v.join('=');
      if (!value || /Expires=Thu, 01 Jan 1970/i.test(c)) this.jar.delete(name!);
      else this.jar.set(name!, value);
    }
    return res;
  }
  get cookie() {
    return [...this.jar].map(([k, v]) => `${k}=${v}`).join('; ');
  }
  async send(method: 'get' | 'post' | 'put', path: string, body?: object) {
    let req = request(server)[method](`/api${path}`).set('Cookie', this.cookie);
    if (body) req = req.send(body);
    return this.store(await req);
  }
}

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  server = app.getHttpServer();
});

afterAll(async () => {
  await app?.close();
});

describe('API e2e', () => {
  const user = new Agent();
  let home: HomeResponse;
  let sessionId: string;
  let session: SessionDto;

  it('health check pings the database', async () => {
    const res = await request(server).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', database: 'ok' });
  });

  it('requires authentication', async () => {
    const res = await request(server).get('/api/home');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('registers, then logs in with httpOnly cookies', async () => {
    expect((await user.send('post', '/auth/register', { email, password })).status).toBe(201);
    user.jar.clear();

    const bad = await user.send('post', '/auth/login', { email, password: 'errada' });
    expect(bad.status).toBe(401);
    expect(bad.body.error.message).toBe('Email ou senha incorretos');

    const res = await user.send('post', '/auth/login', { email: email.toUpperCase(), password });
    expect(res.status).toBe(200);
    const cookies = cookiesOf(res).join('\n');
    expect(cookies).toMatch(/treino_at=.*HttpOnly/);
    expect(cookies).toMatch(/treino_rt=.*SameSite=Lax/);
    expect(cookies).not.toMatch(/Domain=/i);

    const me = await user.send('get', '/me');
    expect(me.body.email).toBe(email);
    expect(me.body.timezone).toBe('America/Sao_Paulo');
  });

  it('validates input with zod (400)', async () => {
    const res = await user.send('post', '/sessions', { id: 'nope' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('home shows the first workout of PLAN_4X', async () => {
    const res = await user.send('get', '/home');
    expect(res.status).toBe(200);
    home = res.body;
    expect(home.activePlan.code).toBe('PLAN_4X');
    expect(home.nextWorkout).toMatchObject({ code: 'PUSH_A', position: 0, exerciseCount: 7 });
    expect(home.sequence).toHaveLength(4);
  });

  it('lists plans and exercises', async () => {
    const plans = await user.send('get', '/plans');
    expect(plans.body.plans.map((p: { code: string }) => p.code)).toEqual([
      'PLAN_4X',
      'PLAN_5X',
      'PLAN_6X',
      'PLAN_AUTO',
    ]);
    const exercises = await user.send('get', '/exercises');
    expect(exercises.body.exercises).toHaveLength(34);
  });

  it('starts a session (idempotent) and rejects a second one', async () => {
    sessionId = randomUUID();
    const body = {
      id: sessionId,
      workoutTemplateId: home.nextWorkout.templateId,
      startedAt: new Date(Date.now() - 3600_000).toISOString(),
      exerciseLogIds: Array.from({ length: 7 }, () => randomUUID()),
    };
    const res = await user.send('post', '/sessions', body);
    expect(res.status).toBe(200);
    session = res.body;
    expect(session.items).toHaveLength(7);
    expect(session.items.map((i) => i.exerciseLogId)).toEqual(body.exerciseLogIds);
    expect(session.items[0]!.lastPerformance).toBeNull();
    expect(session.items[0]!.exercise.loadType).toBe('DUMBBELL_PAIR');

    const again = await user.send('post', '/sessions', body);
    expect(again.status).toBe(200);
    expect(again.body.id).toBe(sessionId);

    const other = await user.send('post', '/sessions', {
      ...body,
      id: randomUUID(),
      exerciseLogIds: undefined,
    });
    expect(other.status).toBe(409);
    expect(other.body.error.code).toBe('SESSION_ALREADY_IN_PROGRESS');
  });

  it('blocks plan switch while a session is in progress', async () => {
    const res = await user.send('put', '/program/plan', { planCode: 'PLAN_5X' });
    expect(res.status).toBe(409);
  });

  it('cannot finish without a completed set (422)', async () => {
    const res = await user.send('post', `/sessions/${sessionId}/finish`, {
      finishedAt: new Date().toISOString(),
    });
    expect(res.status).toBe(422);
  });

  it('saves exercise logs idempotently (decimal loads)', async () => {
    const item = session.items[0]!;
    const body = {
      status: 'DONE',
      sets: [1, 2, 3, 4].map((n) => ({ setNumber: n, loadKg: 16.5, reps: 10, completed: true })),
    };
    for (let i = 0; i < 2; i++) {
      const res = await user.send(
        'put',
        `/sessions/${sessionId}/exercise-logs/${item.exerciseLogId}`,
        body,
      );
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('DONE');
    }
    const current = await user.send('get', '/sessions/current');
    expect(current.body.items[0].sets).toHaveLength(4);
    expect(current.body.items[0].sets[0].loadKg).toBe(16.5);

    const home2 = await user.send('get', '/home');
    expect(home2.body.inProgressSession).toMatchObject({
      id: sessionId,
      doneCount: 1,
      totalCount: 7,
    });
  });

  it('another user cannot see the session (404)', async () => {
    const intruder = new Agent();
    await intruder.send('post', '/auth/register', { email: `x-${Date.now()}@teste.com`, password });
    expect((await intruder.send('get', `/sessions/${sessionId}`)).status).toBe(404);
  });

  it('finishes (idempotent), advances the pointer and marks skipped exercises', async () => {
    const finishedAt = new Date().toISOString();
    const res = await user.send('post', `/sessions/${sessionId}/finish`, { finishedAt });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('COMPLETED');
    expect(res.body.items.filter((i: { status: string }) => i.status === 'SKIPPED')).toHaveLength(
      6,
    );
    expect((await user.send('post', `/sessions/${sessionId}/finish`, { finishedAt })).status).toBe(
      200,
    );

    const h = await user.send('get', '/home');
    expect(h.body.nextWorkout.code).toBe('PULL_A');
    expect(h.body.completedToday.sessionId).toBe(sessionId);
    expect(h.body.inProgressSession).toBeNull();
  });

  it('a new session of the same workout shows lastPerformance and progression hint', async () => {
    const next = randomUUID();
    const res = await user.send('post', '/sessions', {
      id: next,
      workoutTemplateId: home.nextWorkout.templateId,
      startedAt: new Date().toISOString(),
    });
    expect(res.status).toBe(200);
    const supino = res.body.items[0];
    expect(supino.lastPerformance.sets).toHaveLength(4);
    expect(supino.lastPerformance.sets[0]).toMatchObject({ loadKg: 16.5, reps: 10 });
    expect(supino.progressionHint).toBe('INCREASE_LOAD');

    expect((await user.send('post', `/sessions/${next}/discard`)).status).toBe(204);
    expect((await user.send('post', `/sessions/${next}/discard`)).status).toBe(204);
    const write = await user.send(
      'put',
      `/sessions/${next}/exercise-logs/${supino.exerciseLogId}`,
      {
        status: 'DONE',
        sets: [],
      },
    );
    expect(write.status).toBe(409);
    expect((await user.send('get', '/home')).body.nextWorkout.code).toBe('PULL_A');
  });

  it('completed sessions can be corrected from history', async () => {
    const item = session.items[0]!;
    const res = await user.send(
      'put',
      `/sessions/${sessionId}/exercise-logs/${item.exerciseLogId}`,
      {
        status: 'DONE',
        sets: [{ setNumber: 1, loadKg: 18, reps: 9, completed: true }],
      },
    );
    expect(res.status).toBe(200);
    const hist = await user.send('get', '/exercises/supino-reto-halteres/history?limit=5');
    expect(hist.body.entries).toHaveLength(1);
    expect(hist.body.entries[0].bestSet).toMatchObject({ loadKg: 18, reps: 9 });
  });

  it('skip, switch plan and history with skips interleaved', async () => {
    const skip = await user.send('post', '/program/skip', { id: randomUUID() });
    expect(skip.body.nextWorkout.code).toBe('LOWER_FULL');

    const sw = await user.send('put', '/program/plan', { planCode: 'PLAN_5X', startPosition: 1 });
    expect(sw.status).toBe(200);
    expect(sw.body.nextWorkout.code).toBe('PULL_A');

    const history = await user.send('get', '/sessions?limit=1');
    expect(history.body.items[0]).toMatchObject({ kind: 'skip', workoutName: 'Pull A' });
    const page2 = await user.send('get', `/sessions?limit=5&cursor=${history.body.nextCursor}`);
    expect(page2.body.items).toHaveLength(1);
    expect(page2.body.items[0]).toMatchObject({ kind: 'session', id: sessionId });
  });

  it('auto mode: today’s Push rests, Pull is recommended and can be started', async () => {
    const sw = await user.send('put', '/program/plan', { planCode: 'PLAN_AUTO' });
    expect(sw.status).toBe(200);
    const auto: HomeResponse = sw.body;
    expect(auto.mode).toBe('AUTO');
    expect(auto.auto?.categories.find((c) => c.category === 'PUSH')).toMatchObject({
      daysAgo: 0,
      resting: true,
    });
    expect(auto.auto?.recommended).toBe('PULL');
    expect(auto.nextWorkout).toMatchObject({ code: 'AUTO_PULL', name: 'Pull (Auto)' });
    const pull = auto.auto!.workouts.find((w) => w.category === 'PULL')!;
    expect(pull.items.length).toBeGreaterThanOrEqual(6);
    expect(auto.nextWorkout.exerciseCount).toBe(pull.items.length);

    const id = randomUUID();
    const started = await user.send('post', '/sessions', {
      id,
      workoutTemplateId: pull.id,
      startedAt: new Date().toISOString(),
      items: pull.items.map((i) => ({
        exerciseId: i.exercise.id,
        sets: i.target.sets,
        targetType: i.target.type,
        targetMin: i.target.min,
        targetMax: i.target.max,
        restSeconds: i.target.restSeconds,
      })),
    });
    expect(started.status).toBe(200);
    expect(started.body.workoutName).toBe('Pull (Auto)');
    expect(started.body.items.map((i: { exercise: { slug: string } }) => i.exercise.slug)).toEqual(
      pull.items.map((i) => i.exercise.slug),
    );
    expect((await user.send('post', `/sessions/${id}/discard`, {})).status).toBe(204);

    const noItems = await user.send('post', '/sessions', {
      id: randomUUID(),
      workoutTemplateId: pull.id,
      startedAt: new Date().toISOString(),
    });
    expect(noItems.status).toBe(400);
  });

  it('refresh rotates tokens; old refresh token is rejected; logout revokes', async () => {
    const oldRt = user.jar.get('treino_rt');
    const res = await user.send('post', '/auth/refresh');
    expect(res.status).toBe(200);
    expect(user.jar.get('treino_rt')).not.toBe(oldRt);

    const replay = await request(server)
      .post('/api/auth/refresh')
      .set('Cookie', `treino_rt=${oldRt}`);
    expect(replay.status).toBe(401);

    const rt = user.jar.get('treino_rt');
    expect((await user.send('post', '/auth/logout')).status).toBe(204);
    const after = await request(server).post('/api/auth/refresh').set('Cookie', `treino_rt=${rt}`);
    expect(after.status).toBe(401);
  });
});
