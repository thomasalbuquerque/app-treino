import { LOAD_LABELS, type LoadType } from '@treino/contracts';

const nf = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

export const formatKg = (kg: number) => nf.format(kg);

/** "01/12" from "2026-12-01" */
export function formatShortDate(isoDate: string): string {
  const [, m, d] = isoDate.split('-');
  return `${d}/${m}`;
}

export function formatLongDate(iso: string, timeZone = 'America/Sao_Paulo'): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone,
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  }).format(new Date(iso));
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h${String(m).padStart(2, '0')}`;
  return `${m} min`;
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(sec).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** "16 kg × 10", "16 kg cada × 10", "45 s", "PC × 12" */
export function formatPerformanceSet(
  s: { loadKg: number | null; reps: number | null; durationSeconds: number | null },
  loadType: LoadType,
): string {
  if (loadType === 'TIME') {
    const t = `${s.durationSeconds ?? 0} s`;
    return s.loadKg ? `${formatKg(s.loadKg)} kg · ${t}` : t;
  }
  const reps = s.reps ?? 0;
  if (loadType === 'BODYWEIGHT') {
    return s.loadKg ? `PC + ${formatKg(s.loadKg)} kg × ${reps}` : `PC × ${reps}`;
  }
  const each = loadType === 'DUMBBELL_PAIR' ? ' cada' : '';
  return `${formatKg(s.loadKg ?? 0)} kg${each} × ${reps}`;
}

export const loadLabel = (t: LoadType) => LOAD_LABELS[t];

/** Parses "2,5" or "2.5"; returns null for empty/invalid. */
export function parseDecimal(raw: string): number | null {
  const v = raw.trim().replace(',', '.');
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}

export function parseInteger(raw: string): number | null {
  const v = raw.trim();
  if (!/^\d+$/.test(v)) return null;
  return Number(v);
}

/** "hoje", "ontem", "há 3 dias", "nunca" */
export function formatDaysAgo(days: number | null): string {
  if (days === null) return 'nunca';
  if (days <= 0) return 'hoje';
  if (days === 1) return 'ontem';
  return `há ${days} dias`;
}
