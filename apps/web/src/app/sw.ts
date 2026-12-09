/// <reference lib="webworker" />
import { defaultCache } from '@serwist/next/worker';
import type { PrecacheEntry, SerwistGlobalConfig, SerwistPlugin } from 'serwist';
import { CacheFirst, ExpirationPlugin, NetworkFirst, NetworkOnly, Serwist } from 'serwist';
import { OFFLINE_ASSETS, OFFLINE_ASSETS_VERSION } from './sw-assets';

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}
declare const self: ServiceWorkerGlobalScope;

const PAGES_CACHE = 'pages';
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

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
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
        networkTimeoutSeconds: 5,
        plugins: [skipRedirects, treinoShellFallback],
      }),
    },
    {
      matcher: ({ request }) => request.mode === 'navigate',
      handler: new NetworkFirst({
        cacheName: PAGES_CACHE,
        networkTimeoutSeconds: 5,
        plugins: [skipRedirects],
      }),
    },
    ...defaultCache,
  ],
  fallbacks: {
    entries: [{ url: '/offline', matcher: ({ request }) => request.destination === 'document' }],
  },
});

// Download every exercise image and icon at install time so a workout works offline
// even for exercises never opened before.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(ASSETS_CACHE)
      .then((cache) =>
        Promise.allSettled(
          OFFLINE_ASSETS.map((url) => cache.add(new Request(url, { cache: 'reload' }))),
        ),
      ),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('offline-assets-') && k !== ASSETS_CACHE)
            .map((k) => caches.delete(k)),
        ),
      ),
  );
});

serwist.addEventListeners();
