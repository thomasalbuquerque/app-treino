/// <reference lib="webworker" />
import { defaultCache } from '@serwist/next/worker';
import type { PrecacheEntry, SerwistGlobalConfig, SerwistPlugin } from 'serwist';
import { CacheFirst, ExpirationPlugin, NetworkFirst, NetworkOnly, Serwist } from 'serwist';
import { CACHE_SHELL_MESSAGE } from '../lib/offline-shell';
import { OFFLINE_ASSETS, OFFLINE_ASSETS_VERSION } from './sw-assets';

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}
declare const self: ServiceWorkerGlobalScope;

const manifest = self.__SW_MANIFEST;

/** Changes on every build: saved HTML only works with the scripts of the build it came from. */
const BUILD_ID = (manifest ?? [])
  .map((e) => (typeof e === 'string' ? e : `${e.url}${e.revision ?? ''}`))
  .join()
  .split('')
  .reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7)
  .toString(36);

const PAGES_CACHE_PREFIX = 'treino-pages-';
const PAGES_CACHE = `${PAGES_CACHE_PREFIX}${BUILD_ID}`;
/** Enough to open the app and do a whole workout: /treino renders every /treino/* page. */
const SHELL_PAGES = ['/', '/treino'];
const IMAGES_CACHE = 'exercise-images';
const ASSETS_CACHE = `offline-assets-${OFFLINE_ASSETS_VERSION}`;

/** Never store redirects (e.g. to /login) under the original URL. */
const skipRedirects: SerwistPlugin = {
  cacheWillUpdate: async ({ response }) => (response.redirected || !response.ok ? null : response),
};

/**
 * Any /treino/* page (exercise, summary) is rendered client-side by the /treino page,
 * so when offline and not cached we can serve the cached /treino shell instead.
 */
const treinoShellFallback: SerwistPlugin = {
  handlerDidError: async () =>
    (await caches.match('/treino', { cacheName: PAGES_CACHE })) ?? undefined,
};

/** Saves the shell pages. Skipped when logged out (they redirect to /login). */
async function cacheShell({ onlyMissing }: { onlyMissing: boolean }) {
  const cache = await caches.open(PAGES_CACHE);
  await Promise.allSettled(
    SHELL_PAGES.map(async (url) => {
      if (onlyMissing && (await cache.match(url))) return;
      const res = await fetch(url, { cache: 'no-store', credentials: 'same-origin' });
      if (res.ok && !res.redirected) await cache.put(url, res);
    }),
  );
}

const serwist = new Serwist({
  precacheEntries: manifest,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    // API responses are never cached by the SW: offline data lives in IndexedDB.
    {
      matcher: ({ sameOrigin, url }) => sameOrigin && url.pathname.startsWith('/api/'),
      handler: new NetworkOnly(),
    },
    // Exercise images must work offline: cache-first (also pre-warmed on install, below).
    {
      matcher: ({ sameOrigin, url }) => sameOrigin && url.pathname.startsWith('/exercises/'),
      handler: new CacheFirst({
        cacheName: IMAGES_CACHE,
        plugins: [
          {
            cachedResponseWillBeUsed: async ({ cachedResponse, request }) =>
              cachedResponse ??
              (await caches.match(request.url, { cacheName: ASSETS_CACHE })) ??
              null,
          },
          new ExpirationPlugin({ maxEntries: 200, maxAgeSeconds: 365 * 24 * 3600 }),
        ],
      }),
    },
    {
      matcher: ({ sameOrigin, url }) => sameOrigin && url.pathname.startsWith('/icons/'),
      handler: new CacheFirst({
        cacheName: IMAGES_CACHE,
        plugins: [new ExpirationPlugin({ maxEntries: 200, maxAgeSeconds: 365 * 24 * 3600 })],
      }),
    },
    // HTML: network-first, cached copy when offline.
    {
      matcher: ({ request, url }) =>
        request.mode === 'navigate' && url.pathname.startsWith('/treino'),
      handler: new NetworkFirst({
        cacheName: PAGES_CACHE,
        networkTimeoutSeconds: 3,
        plugins: [skipRedirects, treinoShellFallback],
      }),
    },
    {
      matcher: ({ request }) => request.mode === 'navigate',
      handler: new NetworkFirst({
        cacheName: PAGES_CACHE,
        networkTimeoutSeconds: 3,
        plugins: [skipRedirects],
      }),
    },
    ...defaultCache,
  ],
  fallbacks: {
    entries: [{ url: '/offline', matcher: ({ request }) => request.destination === 'document' }],
  },
});

// Sent by the home screen: covers the first use, when the install ran before the login.
self.addEventListener('message', (event) => {
  if ((event.data as { type?: string } | null)?.type === CACHE_SHELL_MESSAGE)
    event.waitUntil(cacheShell({ onlyMissing: true }));
});

// Download every exercise image and icon at install time so a workout works offline
// even for exercises never opened before.
self.addEventListener('install', (event) => {
  event.waitUntil(
    Promise.all([
      cacheShell({ onlyMissing: false }),
      caches
        .open(ASSETS_CACHE)
        .then((cache) =>
          Promise.allSettled(
            OFFLINE_ASSETS.map((url) => cache.add(new Request(url, { cache: 'reload' }))),
          ),
        ),
    ]),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter(
            (k) =>
              (k.startsWith('offline-assets-') && k !== ASSETS_CACHE) ||
              (k.startsWith(PAGES_CACHE_PREFIX) && k !== PAGES_CACHE) ||
              k === 'pages', // name used by older versions
          )
          .map((k) => caches.delete(k)),
      ),
    ),
  );
});

serwist.addEventListeners();
