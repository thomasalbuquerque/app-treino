'use client';

import { useQuery } from '@tanstack/react-query';
import type { ExerciseHistoryEntry, ExerciseHistoryResponse, LoadType } from '@treino/contracts';
import { useState } from 'react';
import { Card, EmptyState, ErrorState, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { formatKg, formatPerformanceSet, formatShortDate } from '@/lib/format';
import { chartDomain, chartPoints, defaultMetric, type ChartMetric } from './best-set-chart-data';

const METRIC_LABEL: Record<ChartMetric, string> = { load: 'Carga', reps: 'Reps', time: 'Tempo' };
const METRIC_UNIT: Record<ChartMetric, string> = { load: 'kg', reps: 'reps', time: 's' };

/** Lightweight SVG line chart of the best set over time, by load or reps (or time). */
export function BestSetChart({
  entries,
  loadType,
}: {
  entries: ExerciseHistoryEntry[];
  loadType: LoadType;
}) {
  const isTime = loadType === 'TIME';
  const [metric, setMetric] = useState<ChartMetric>(() => defaultMetric(entries, isTime));
  const [selected, setSelected] = useState<number | null>(null);
  const points = chartPoints(entries, metric);
  if (points.length < 2)
    return <p className="text-sm text-muted">O gráfico aparece a partir de 2 treinos.</p>;

  const W = 320;
  const H = 150;
  const left = 56;
  const right = 12;
  const top = 12;
  const bottom = 24;
  const vals = points.map((p) => p.v);
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const [dMin, dMax] = chartDomain(vals);
  const x = (i: number) => left + (i * (W - left - right)) / (points.length - 1);
  const y = (v: number) => H - bottom - ((v - dMin) / (dMax - dMin)) * (H - top - bottom);
  const d = points
    .map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`)
    .join(' ');
  const unit = METRIC_UNIT[metric];
  const ticks = hi === lo ? [hi] : [hi, lo];
  const active = selected !== null && selected < points.length ? selected : points.length - 1;
  const current = points[active]!;

  const pick = (clientX: number, el: SVGSVGElement) => {
    const r = el.getBoundingClientRect();
    const sx = ((clientX - r.left) / r.width) * W;
    const step = (W - left - right) / (points.length - 1);
    setSelected(Math.min(points.length - 1, Math.max(0, Math.round((sx - left) / step))));
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-sm text-muted">Melhor série</p>
        {!isTime && (
          <div
            className="flex gap-1 rounded-full bg-surface-2 p-1"
            role="group"
            aria-label="Métrica"
          >
            {(['load', 'reps'] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={metric === m}
                onClick={() => {
                  setMetric(m);
                  setSelected(null);
                }}
                className={`min-h-8 rounded-full px-3 text-sm ${
                  metric === m ? 'bg-accent font-semibold text-black' : 'text-muted'
                }`}
              >
                {METRIC_LABEL[m]}
              </button>
            ))}
          </div>
        )}
      </div>
      <p className="tabular mb-1 text-sm">
        <span className="text-muted">{formatShortDate(current.date)} · </span>
        <span className="font-semibold">
          {formatPerformanceSet(current.entry.bestSet!, loadType)}
        </span>
      </p>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-pan-y select-none"
        role="img"
        aria-label={`Evolução da melhor série (${unit})`}
        onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
        onPointerMove={(e) => pick(e.clientX, e.currentTarget)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={left}
              x2={W - right}
              y1={y(t)}
              y2={y(t)}
              stroke="var(--color-border)"
              strokeDasharray="3 3"
            />
            <text
              x={left - 6}
              y={y(t) + 4}
              fill="var(--color-muted)"
              fontSize={11}
              textAnchor="end"
            >
              {formatKg(t)} {unit}
            </text>
          </g>
        ))}
        <line x1={x(active)} x2={x(active)} y1={top} y2={H - bottom} stroke="var(--color-border)" />
        <path
          d={d}
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {points.map((p, i) => (
          <circle
            key={i}
            cx={x(i)}
            cy={y(p.v)}
            r={i === active ? 5 : 4}
            fill="var(--color-accent)"
            stroke="var(--color-surface)"
            strokeWidth={2}
          />
        ))}
        <text x={left} y={H - 6} fill="var(--color-muted)" fontSize={11}>
          {formatShortDate(points[0]!.date)}
        </text>
        <text x={W - right} y={H - 6} fill="var(--color-muted)" fontSize={11} textAnchor="end">
          {formatShortDate(points.at(-1)!.date)}
        </text>
      </svg>
    </div>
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
  return (
    <div className="flex flex-col gap-3 px-4 pt-4">
      <h2 className="text-2xl font-bold">{exercise.name}</h2>
      {entries.length === 0 ? (
        <EmptyState>Nenhuma execução registrada ainda.</EmptyState>
      ) : (
        <>
          <Card>
            <BestSetChart entries={entries} loadType={exercise.loadType} />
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
