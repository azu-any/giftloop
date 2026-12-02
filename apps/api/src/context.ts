import type { Context } from 'hono';
import type { AppDatabase } from './db/client.js';
import type {
  EmailProvider,
  WebPushSender,
} from './notifications/types.js';

export interface AppServices {
  db: AppDatabase;
  runtime: 'worker' | 'node';
  appUrl: string;
  sessionSecret: string;
  emailProvider?: EmailProvider | null;
  webPushSender?: WebPushSender | null;
  now?: () => number;
}

export type AppEnv = {
  Variables: {
    services: AppServices;
  };
};

export type ServicesResolver = (c: Context<AppEnv>) => AppServices;

export function getNow(services: AppServices): number {
  return services.now ? services.now() : Date.now();
}

export function getRequestOrigin(c: Context<AppEnv>): string {
  const configured = c.get('services').appUrl.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  return new URL(c.req.url).origin;
}

export function isHttpsRequest(c: Context<AppEnv>): boolean {
  const proto = c.req.header('x-forwarded-proto');
  if (proto) {
    return proto.split(',')[0]?.trim().toLowerCase() === 'https';
  }
  return new URL(c.req.url).protocol === 'https:';
}

export function unlockCookieName(drawId: string): string {
  const safePrefix = drawId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 12);
  return `od_unlock_${safePrefix}`;
}
