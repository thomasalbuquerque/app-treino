import withSerwistInit from '@serwist/next';
import type { NextConfig } from 'next';

const apiUrl = (process.env.API_URL ?? 'http://localhost:3001').replace(/\/+$/, '');

const withSerwist = withSerwistInit({
  swSrc: 'src/app/sw.ts',
  swDest: 'public/sw.js',
  cacheOnNavigation: true,
  reloadOnOnline: false,
  additionalPrecacheEntries: [
    { url: '/offline', revision: process.env.VERCEL_GIT_COMMIT_SHA ?? `${Date.now()}` },
  ],
});

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ['@treino/contracts'],
  // Same-origin proxy: the browser only talks to /api on the web domain, so auth cookies are
  // first-party (important for Safari/iOS) and no CORS is needed.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }];
  },
  async headers() {
    return [
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
    ];
  },
};

// The service worker is only built in production (`next build --webpack`): Serwist's Next plugin
// relies on webpack, while `next dev` uses Turbopack.
export default process.env.NODE_ENV === 'development' ? nextConfig : withSerwist(nextConfig);
