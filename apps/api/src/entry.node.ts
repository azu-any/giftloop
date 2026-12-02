import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { ensureRuntimeSecrets } from './db/settings.js';
import { createSqliteDb, runSqliteMigrations } from './db/sqlite.js';
import { purgeExpiredDraws } from './jobs/cleanup.js';
import { createResendEmailProvider } from './notifications/email-resend.js';
import { createSmtpEmailProvider } from './notifications/email-smtp.js';
import type { EmailProvider } from './notifications/types.js';
import { createWebPushSender } from './notifications/web-push.js';

function resolveEmailProvider(): EmailProvider | null {
  const from = process.env.EMAIL_FROM?.trim();
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey && from) {
    return createResendEmailProvider({ apiKey: resendKey, from });
  }

  const smtpHost = process.env.SMTP_HOST?.trim();
  if (smtpHost && from) {
    return createSmtpEmailProvider({
      host: smtpHost,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      user: process.env.SMTP_USER?.trim() || undefined,
      pass: process.env.SMTP_PASS?.trim() || undefined,
      from,
    });
  }

  return null;
}

function ensureDatabaseDirectory(databaseUrl: string): void {
  if (!databaseUrl.startsWith('file:')) return;
  const filePath = databaseUrl.slice('file:'.length);
  if (filePath === ':memory:' || !filePath) return;
  const dir = path.dirname(path.resolve(filePath));
  fs.mkdirSync(dir, { recursive: true });
}

export async function startNodeServer() {
  const port = Number(process.env.PORT || 3000);
  const databaseUrl = process.env.DATABASE_PATH?.trim() || 'file:./data/app.db';
  const appUrl = process.env.APP_URL?.trim() || `http://localhost:${port}`;

  ensureDatabaseDirectory(databaseUrl);
  const conn = await createSqliteDb(databaseUrl);
  await runSqliteMigrations(conn);

  const secrets = await ensureRuntimeSecrets(conn.db, {
    sessionSecret: process.env.SESSION_SECRET,
    vapidPublicKey: process.env.VAPID_PUBLIC_KEY,
    vapidPrivateKey: process.env.VAPID_PRIVATE_KEY,
    vapidSubject: process.env.VAPID_SUBJECT,
  });

  const emailProvider = resolveEmailProvider();
  const webPushSender = createWebPushSender(secrets.vapid);

  const app = createApp(() => ({
    db: conn.db,
    runtime: 'node',
    appUrl,
    sessionSecret: secrets.sessionSecret,
    emailProvider,
    webPushSender,
  }));

  const defaultStaticDir = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '../../web/dist',
  );
  const staticDir = process.env.STATIC_DIR?.trim() || defaultStaticDir;

  if (fs.existsSync(staticDir)) {
    const relativeRoot = path.relative(process.cwd(), staticDir) || '.';
    app.use('/*', serveStatic({ root: relativeRoot }));
    app.get('*', async (c) => {
      const indexHtml = fs.readFileSync(path.join(staticDir, 'index.html'), 'utf-8');
      return c.html(indexHtml);
    });
  }

  // Initial cleanup + daily sweep for 90-day expired draws
  await purgeExpiredDraws(conn.db);
  const cleanupTimer = setInterval(() => {
    void purgeExpiredDraws(conn.db).catch((err) => {
      console.error('Scheduled expired-draw cleanup failed:', err);
    });
  }, 24 * 60 * 60 * 1000);
  cleanupTimer.unref();

  const server = serve({ fetch: app.fetch, port }, (info) => {
    console.log(
      `OnlineDraw server listening on http://localhost:${info.port} (email=${emailProvider?.name ?? 'off'}, webPush=on)`,
    );
  });

  const shutdown = () => {
    clearInterval(cleanupTimer);
    server.close();
    conn.close();
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  return { server, conn, shutdown };
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  void startNodeServer();
}
