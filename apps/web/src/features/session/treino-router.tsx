'use client';

import { usePathname } from 'next/navigation';
import { ExerciseScreen } from './exercise-screen';
import { SessionScreen } from './session-screen';
import { SummaryScreen } from './summary-screen';

const EXERCISE_RE = /^\/treino\/([0-9a-f-]{36})\/?$/i;

/** Renders /treino, /treino/<exerciseLogId> and /treino/resumo from one client tree. */
export function TreinoRouter() {
  const pathname = usePathname();
  if (pathname.startsWith('/treino/resumo')) return <SummaryScreen />;
  const m = EXERCISE_RE.exec(pathname);
  if (m) return <ExerciseScreen exerciseLogId={m[1]!} />;
  return <SessionScreen />;
}
