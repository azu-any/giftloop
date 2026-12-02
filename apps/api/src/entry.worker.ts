import { createApp } from './app.js';
import type { AppServices } from './context.js';
import { createD1Db } from './db/d1.js';
import { purgeExpiredDraws } from './jobs/cleanup.js';
import { createResendEmailProvider } from './notifications/email-resend.js';
import { createWebPushSender } from './notifications/web-push.js';

export interface WorkerEnv {
  DB: D1Database;
  ASSETS?: Fetcher;
  APP_URL?: string;
  SESSION_SECRET?: string;
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
  VAPID_SUBJECT?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
}

function buildWorkerServices(env: WorkerEnv, requestUrl: string): AppServices {
  const emailProvider =
    env.RESEND_API_KEY && env.EMAIL_FROM
      ? createResendEmailProvider({
          apiKey: env.RESEND_API_KEY,
          from: env.EMAIL_FROM,
        })
      : null;

  const webPushSender =
    env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY
      ? createWebPushSender({
          publicKey: env.VAPID_PUBLIC_KEY,
          privateKey: env.VAPID_PRIVATE_KEY,
          subject: env.VAPID_SUBJECT ?? 'mailto:admin@onlinedraw.app',
        })
      : null;

  return {
    db: createD1Db(env.DB),
    runtime: 'worker',
    appUrl: env.APP_URL?.trim() || new URL(requestUrl).origin,
    sessionSecret: env.SESSION_SECRET?.trim() || 'dev-insecure-worker-secret',
    emailProvider,
    webPushSender,
  };
}

function withSecurityHeaders(response: Response, pathname: string): Response {
  const headers = new Headers(response.headers);
  headers.set('Referrer-Policy', 'no-referrer');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  if (pathname.startsWith('/manage/') || pathname.startsWith('/p/')) {
    headers.set('X-Robots-Tag', 'noindex, nofollow');
    headers.set('Cache-Control', 'no-store');
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

const workerHandler: ExportedHandler<WorkerEnv> = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      const app = createApp(() => buildWorkerServices(env, request.url));
      return app.fetch(request, env, ctx);
    }

    if (env.ASSETS) {
      const assetRes = await env.ASSETS.fetch(request);
      return withSecurityHeaders(assetRes, url.pathname);
    }

    return new Response('Not Found', { status: 404 });
  },

  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(purgeExpiredDraws(createD1Db(env.DB)));
  },
};

export default workerHandler;
