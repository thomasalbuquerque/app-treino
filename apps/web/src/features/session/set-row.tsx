'use client';

import { repsLabel, type SessionItemDto } from '@treino/contracts';
import { useEffect, useRef, useState } from 'react';
import { formatClock, formatKg, loadLabel, parseDecimal, parseInteger } from '@/lib/format';
import type { LocalSet } from './types';

interface Props {
  item: { exercise: Pick<SessionItemDto['exercise'], 'loadType' | 'slug' | 'isUnilateral'> };
  set: LocalSet;
  suggestedLoad: number | null;
  placeholder: number | null;
  onChange: (patch: Partial<LocalSet>) => void;
  onComplete: (completed: boolean, patch: Partial<LocalSet>) => void;
  /** Preview mode: everything is shown but locked. */
  readOnly?: boolean;
}

const kgText = (v: number | null) => (v == null ? '' : formatKg(v));
const intText = (v: number | null) => (v == null ? '' : String(v));

function Stepper({
  label,
  value,
  onText,
  onStep,
  inputMode,
  placeholder,
  disabled,
  invalid,
  inputRef,
}: {
  label: string;
  value: string;
  onText: (v: string) => void;
  onStep: (dir: 1 | -1) => void;
  inputMode: 'decimal' | 'numeric';
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  inputRef?: React.Ref<HTMLInputElement>;
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <span className="truncate text-xs text-muted" aria-hidden>
        {label}
      </span>
      <div
        className={`flex h-12 items-stretch overflow-hidden rounded-xl border bg-bg focus-within:border-accent ${
          invalid ? 'border-danger' : 'border-border'
        }`}
      >
        <button
          type="button"
          aria-label={`Diminuir ${label}`}
          disabled={disabled}
          onClick={() => onStep(-1)}
          className="w-9 shrink-0 bg-surface-2 text-xl active:bg-border disabled:opacity-40 min-[360px]:w-11"
        >
          −
        </button>
        <input
          ref={inputRef}
          aria-label={label}
          inputMode={inputMode}
          enterKeyHint="done"
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          onChange={(e) => onText(e.target.value)}
          className="tabular w-full min-w-0 bg-transparent text-center text-lg font-bold outline-none placeholder:text-muted/50 [-webkit-text-fill-color:currentcolor] disabled:opacity-90 min-[360px]:text-xl"
        />
        <button
          type="button"
          aria-label={`Aumentar ${label}`}
          disabled={disabled}
          onClick={() => onStep(1)}
          className="w-9 shrink-0 bg-surface-2 text-xl active:bg-border disabled:opacity-40 min-[360px]:w-11"
        >
          +
        </button>
      </div>
    </div>
  );
}

export function SetRow({
  item,
  set,
  suggestedLoad,
  placeholder,
  onChange,
  onComplete,
  readOnly = false,
}: Props) {
  const loadType = item.exercise.loadType;
  const isTime = loadType === 'TIME';
  const effectiveLoad = set.loadKg ?? (set.completed ? null : suggestedLoad);
  const metric = isTime ? set.durationSeconds : set.reps;

  const [loadText, setLoadText] = useState(kgText(effectiveLoad));
  const [metricText, setMetricText] = useState(intText(metric));
  const [invalid, setInvalid] = useState(false);
  const metricRef = useRef<HTMLInputElement>(null);

  // Sync when the value changes from outside (prefill, restore), keeping partial input like "2,".
  const [prevLoad, setPrevLoad] = useState(effectiveLoad);
  if (prevLoad !== effectiveLoad) {
    setPrevLoad(effectiveLoad);
    if (parseDecimal(loadText) !== effectiveLoad) setLoadText(kgText(effectiveLoad));
  }
  const [prevMetric, setPrevMetric] = useState(metric);
  if (prevMetric !== metric) {
    setPrevMetric(metric);
    if (parseInteger(metricText) !== metric) setMetricText(intText(metric));
  }

  // Stopwatch for TIME exercises
  const [watchStart, setWatchStart] = useState<number | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (watchStart === null) return;
    const id = setInterval(() => setTick(Date.now()), 250);
    return () => clearInterval(id);
  }, [watchStart]);
  const elapsed = watchStart ? Math.max(0, Math.floor((tick - watchStart) / 1000)) : 0;

  const metricKey = isTime ? 'durationSeconds' : 'reps';
  const metricStep = isTime ? 5 : 1;

  function commitLoad(text: string) {
    setLoadText(text);
    const v = parseDecimal(text);
    if (text.trim() === '' || v !== null) onChange({ loadKg: v });
  }

  function commitMetric(text: string) {
    setMetricText(text);
    setInvalid(false);
    const v = parseInteger(text);
    if (text.trim() === '' || v !== null) onChange({ [metricKey]: v });
  }

  function toggle() {
    if (set.completed) return onComplete(false, {});
    const value = metric ?? placeholder;
    if (value == null) {
      setInvalid(true);
      metricRef.current?.focus();
      return;
    }
    onComplete(true, { [metricKey]: value, loadKg: isTime ? (set.loadKg ?? null) : effectiveLoad });
  }

  const label = loadLabel(loadType);

  return (
    <div
      className={`rounded-2xl border p-3 ${set.completed ? 'border-accent/50 bg-accent/10' : 'border-border bg-surface'}`}
      data-testid={`set-${set.setNumber}`}
    >
      <div className="mb-1 flex items-center gap-2">
        <span className="flex-1 text-sm font-semibold text-muted">Série {set.setNumber}</span>
        {isTime && !set.completed && !readOnly && (
          <button
            type="button"
            className="h-11 rounded-xl bg-surface-2 px-3 text-sm"
            onClick={() => {
              if (watchStart === null) {
                setWatchStart(Date.now());
                setTick(Date.now());
              } else {
                const secs = Math.floor((Date.now() - watchStart) / 1000);
                setWatchStart(null);
                commitMetric(String(secs));
              }
            }}
          >
            {watchStart === null ? '⏱ Iniciar' : `⏹ Parar ${formatClock(elapsed)}`}
          </button>
        )}
        <button
          type="button"
          onClick={toggle}
          disabled={readOnly}
          aria-pressed={set.completed}
          aria-label={
            set.completed ? `Desmarcar série ${set.setNumber}` : `Concluir série ${set.setNumber}`
          }
          className={`h-11 w-20 shrink-0 rounded-xl text-2xl font-bold disabled:opacity-40 ${
            set.completed ? 'bg-accent text-black' : 'border border-border bg-surface-2 text-muted'
          }`}
        >
          ✓
        </button>
      </div>
      <div className="flex items-end gap-3">
        {label && (
          <Stepper
            label={label}
            value={loadText}
            inputMode="decimal"
            disabled={set.completed || readOnly}
            onText={commitLoad}
            onStep={(dir) => commitLoad(kgText(Math.max(0, (parseDecimal(loadText) ?? 0) + dir)))}
          />
        )}
        <Stepper
          label={repsLabel({
            slug: item.exercise.slug,
            isUnilateral: item.exercise.isUnilateral,
            loadType,
          })}
          value={metricText}
          inputMode="numeric"
          placeholder={placeholder != null ? String(placeholder) : undefined}
          disabled={set.completed || readOnly}
          invalid={invalid}
          inputRef={metricRef}
          onText={commitMetric}
          onStep={(dir) =>
            commitMetric(
              String(
                Math.max(0, (parseInteger(metricText) ?? placeholder ?? 0) + dir * metricStep),
              ),
            )
          }
        />
      </div>
    </div>
  );
}
