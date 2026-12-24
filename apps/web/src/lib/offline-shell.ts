/** Message the service worker understands (see app/sw.ts). */
export const CACHE_SHELL_MESSAGE = 'CACHE_SHELL';

/**
 * Asks the service worker to save the pages needed to open the app and train without internet.
 * Must run while logged in: before that, those pages redirect to /login.
 */
export function cacheOfflineShell() {
  if (!('serviceWorker' in navigator)) return;
  void navigator.serviceWorker.ready.then((reg) =>
    reg.active?.postMessage({ type: CACHE_SHELL_MESSAGE }),
  );
}
