'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { formatTarget, type SessionDto, type SessionItemDto } from '@treino/contracts';
import Link from 'next/link';
import { useState } from 'react';
import { Badge, Button, Card, ErrorState, Spinner } from '@/components/ui';
import { ApiError, api } from '@/lib/api';
import {
  formatDuration,
  formatLongDate,
  formatPerformanceSet,
  loadLabel,
  parseDecimal,
  parseInteger,
} from '@/lib/format';
import { getOutbox } from '@/lib/outbox';
import { toSavePayload } from '@/features/session/session-logic';

type Draft = { loadKg: string; metric: string; completed: boolean; setNumber: number }[];

function EditableItem({ session, item }: { session: SessionDto; item: SessionItemDto }) {
  const qc = useQueryClient();
  const isTime = item.exercise.loadType === 'TIME';
  const [draft, setDraft] = useState<Draft | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function startEdit() {
    setMsg(null);
    setDraft(
      item.sets.map((s) => ({
        setNumber: s.setNumber,
        completed: s.completed,
        loadKg: s.loadKg == null ? '' : String(s.loadKg).replace('.', ','),
        metric: String((isTime ? s.durationSeconds : s.reps) ?? ''),
      })),
    );
  }

  async function save() {
    if (!draft) return;
    const sets = draft.map((d) => ({
      setNumber: d.setNumber,
      completed: d.completed,
      loadKg: parseDecimal(d.loadKg),
      reps: isTime ? null : parseInteger(d.metric),
      durationSeconds: isTime ? parseInteger(d.metric) : null,
    }));
    const updated: SessionItemDto = { ...item, sets };
    const path = `/sessions/${session.id}/exercise-logs/${item.exerciseLogId}`;
    setSaving(true);
    try {
      await api.put(path, toSavePayload(updated));
      setMsg('Salvo ✓');
    } catch (e) {
      if (e instanceof ApiError && e.isNetwork) {
        await getOutbox().enqueue({
          kind: 'saveLog',
          method: 'PUT',
          path,
          body: toSavePayload(updated),
          dedupeKey: `log:${item.exerciseLogId}`,
          sessionId: session.id,
        });
        setMsg('Sem conexão — será enviado depois');
      } else {
        setMsg(e instanceof ApiError ? e.message : 'Não foi possível salvar');
        setSaving(false);
        return;
      }
    }
    qc.setQueryData<SessionDto>(['session', session.id], (s) =>
      s
        ? {
            ...s,
            items: s.items.map((i) =>
              i.exerciseLogId === item.exerciseLogId ? { ...i, sets } : i,
            ),
          }
        : s,
    );
    void qc.invalidateQueries({ queryKey: ['exercise-history', item.exercise.slug] });
    setDraft(null);
    setSaving(false);
  }

  const done = item.sets.filter((s) => s.completed);
  return (
    <Card>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{item.exercise.name}</p>
          <p className="text-sm text-muted">{formatTarget(item.target)}</p>
        </div>
        {item.status === 'SKIPPED' && <Badge tone="warn">pulado</Badge>}
      </div>

      {!draft ? (
        <>
          <p className="tabular mt-2">
            {done.length
              ? done.map((s) => formatPerformanceSet(s, item.exercise.loadType)).join(' · ')
              : '—'}
          </p>
          <div className="mt-3 flex items-center gap-3">
            <Button variant="secondary" onClick={startEdit} disabled={item.sets.length === 0}>
              Editar
            </Button>
            <Link
              href={`/historico/exercicio/${item.exercise.slug}`}
              className="text-sm text-accent underline"
            >
              Histórico do exercício
            </Link>
            {msg && <span className="text-sm text-muted">{msg}</span>}
          </div>
        </>
      ) : (
        <div className="mt-3 flex flex-col gap-2">
          {draft.map((d, idx) => (
            <div key={d.setNumber} className="flex items-center gap-2">
              <span className="w-6 text-sm text-muted">{d.setNumber}</span>
              {loadLabel(item.exercise.loadType) && (
                <input
                  aria-label={`Carga série ${d.setNumber}`}
                  inputMode="decimal"
                  value={d.loadKg}
                  placeholder="kg"
                  onChange={(e) =>
                    setDraft(
                      draft.map((x, i) => (i === idx ? { ...x, loadKg: e.target.value } : x)),
                    )
                  }
                  className="tabular h-12 w-full rounded-xl border border-border bg-bg text-center text-lg"
                />
              )}
              <input
                aria-label={`${isTime ? 'Segundos' : 'Reps'} série ${d.setNumber}`}
                inputMode="numeric"
                value={d.metric}
                placeholder={isTime ? 's' : 'reps'}
                onChange={(e) =>
                  setDraft(draft.map((x, i) => (i === idx ? { ...x, metric: e.target.value } : x)))
                }
                className="tabular h-12 w-full rounded-xl border border-border bg-bg text-center text-lg"
              />
              <button
                aria-pressed={d.completed}
                aria-label={`Série ${d.setNumber} concluída`}
                onClick={() =>
                  setDraft(draft.map((x, i) => (i === idx ? { ...x, completed: !x.completed } : x)))
                }
                className={`h-12 w-12 shrink-0 rounded-xl text-xl ${d.completed ? 'bg-accent text-black' : 'border border-border bg-surface-2 text-muted'}`}
              >
                ✓
              </button>
            </div>
          ))}
          <div className="mt-1 grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => setDraft(null)}>
              Cancelar
            </Button>
            <Button onClick={save} disabled={saving}>
              {saving ? 'Salvando…' : 'Salvar'}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

export function SessionDetail({ sessionId }: { sessionId: string }) {
  const q = useQuery({
    queryKey: ['session', sessionId],
    queryFn: () => api.get<SessionDto>(`/sessions/${sessionId}`),
  });
  if (q.isPending) return <Spinner />;
  if (q.isError)
    return (
      <ErrorState message="Não foi possível carregar este treino." onRetry={() => q.refetch()} />
    );
  const s = q.data;
  const duration = s.finishedAt
    ? (new Date(s.finishedAt).getTime() - new Date(s.startedAt).getTime()) / 1000
    : 0;
  return (
    <div className="flex flex-col gap-3 px-4 pt-4">
      <div>
        <h2 className="text-2xl font-bold">{s.workoutName}</h2>
        <p className="capitalize text-muted">
          {formatLongDate(s.finishedAt ?? s.startedAt)} · {formatDuration(duration)}
        </p>
      </div>
      {s.items.map((item) => (
        <EditableItem key={item.exerciseLogId} session={s} item={item} />
      ))}
    </div>
  );
}
