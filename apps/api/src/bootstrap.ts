import type { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { APP_CONFIG, type AppConfig } from './shared/infrastructure/config.js';

/** Shared HTTP setup for main.ts and e2e tests. */
export function configureApp(app: INestApplication): AppConfig {
  const config = app.get<AppConfig>(APP_CONFIG);
  const express = app as NestExpressApplication;
  if (config.trustProxy) express.set('trust proxy', true);
  express.disable('x-powered-by');
  app.setGlobalPrefix('api');
  app.use(helmet());
  app.use(cookieParser());
  // In production the web app calls the API through its own origin (Next rewrites),
  // so CORS is only needed for direct calls during development.
  if (config.webOrigin && config.nodeEnv !== 'production') {
    app.enableCors({ origin: config.webOrigin, credentials: true });
  }
  app.enableShutdownHooks();
  return config;
}
