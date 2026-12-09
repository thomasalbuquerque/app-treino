'use client';

/**
 * In-workout navigation uses the History API (integrated with Next's router), so moving between
 * exercises never needs a server round-trip and keeps working offline.
 */
export function goTo(path: string, opts: { replace?: boolean } = {}) {
  if (opts.replace) window.history.replaceState(null, '', path);
  else window.history.pushState(null, '', path);
  window.scrollTo(0, 0);
}

export const exercisePath = (exerciseLogId: string) => `/treino/${exerciseLogId}`;
