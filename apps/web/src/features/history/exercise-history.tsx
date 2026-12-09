'use client';

import { useQuery } from '@tanstack/react-query';
import type { ExerciseHistoryEntry, ExerciseHistoryResponse } from '@treino/contracts';
import { Card, EmptyState, ErrorState, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { formatKg, formatPerformanceSet, formatShortDate } from '@/lib/format';

/** Lightweight SVG line chart of the best set over time. */
export function BestSetChart({
  entries,
  isTime,
}: {
  entries: ExerciseHistoryEntry[];
  isTime: boolean;
}) {
  const points = [...entries]
    .reverse()
    .map((e) => ({
      date: e.date,
      v: (isTime ? e.bestSet?.durationSeconds : e.bestSet?.loadKg) ?? 0,
    }));
  if (points.length < 2)
    return <p className="text-sm text-muted">O gráfico aparece a partir de 2 treinos.</p>;
  const W = 320;
  const H = 140;
  const pad = 24;
  const vals = points.map((p) => p.v);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const x = (i: number) => pad + (i * (W - 2 * pad)) / (points.length - 1);
  const y = (v: number) => H - pad - ((v - min) / span) * (H - 2 * pad);
  const d = points
    .map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`)
    .join(' ');
  const unit = isTime ? 's' : 'kg';
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full"
      role="img"
      aria-label={`Evolução da melhor série (${unit})`}
    >
      <line x1={pad} x2={W - pad} y1={H - pad} y2={H - pad} stroke="var(--color-border)" />
      <path
        d={d}
        fill="none"
        stroke="var(--color-accent)"
        strokeWidth={2.5}
        strokeLinejoin="round"
      />
      {points.map((p, i) => (
        <circle key={i} cx={x(i)} cy={y(p.v)} r={3.5} fill="var(--color-accent)" />
      ))}
      <text x={pad} y={14} fill="var(--color-muted)" fontSize={11}>
        {formatKg(max)} {unit}
      </text>
      <text x={pad} y={H - 6} fill="var(--color-muted)" fontSize={11}>
        {formatShortDate(points[0]!.date)}
      </text>
      <text x={W - pad} y={H - 6} fill="var(--color-muted)" fontSize={11} textAnchor="end">
        {formatShortDate(points.at(-1)!.date)}
      </text>
    </svg>
  );
}

export function ExerciseHistory({ slug }: { slug: string }) {
  const q = useQuery({
    queryKey: ['exercise-history', slug],
    queryFn: () =>
      api.get<ExerciseHistoryResponse>(`/exercises/${encodeURIComponent(slug)}/history?limit=30`),
  });
  if (q.isPending) return <Spinner />;
  if (q.isError)
    return (
      <ErrorState message="Não foi possível carregar o histórico." onRetry={() => q.refetch()} />
    );
  const { exercise, entries } = q.data;
  const isTime = exercise.loadType === 'TIME';
  return (
    <div className="flex flex-col gap-3 px-4 pt-4">
      <h2 className="text-2xl font-bold">{exercise.name}</h2>
      {entries.length === 0 ? (
        <EmptyState>Nenhuma execução registrada ainda.</EmptyState>
      ) : (
        <>
          <Card>
            <p className="mb-2 text-sm text-muted">Melhor série ({isTime ? 'tempo' : 'carga'})</p>
            <BestSetChart entries={entries} isTime={isTime} />
          </Card>
          <Card className="p-0">
            <table className="w-full text-left text-sm">
              <thead className="text-muted">
                <tr>
                  <th className="px-4 py-2 font-normal">Data</th>
                  <th className="px-2 py-2 font-normal">Séries</th>
                  <th className="px-4 py-2 font-normal">Melhor</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.exerciseLogId} className="border-t border-border align-top">
                    <td className="tabular px-4 py-2">{formatShortDate(e.date)}</td>
                    <td className="tabular px-2 py-2">
                      {e.sets.map((s) => formatPerformanceSet(s, exercise.loadType)).join(' · ')}
                    </td>
                    <td className="tabular px-4 py-2 font-semibold">
                      {e.bestSet ? formatPerformanceSet(e.bestSet, exercise.loadType) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </div>
  );
}
