import { Hono } from 'hono';
import type { AppEnv, ServicesResolver } from './context.js';
import { securityHeadersMiddleware } from './middleware/security.js';
import { drawsRoute } from './routes/draws.js';
import { manageRoute } from './routes/manage.js';
import { participantRoute } from './routes/participant.js';

export function createApp(resolveServices: ServicesResolver) {
  const app = new Hono<AppEnv>();

  app.use('*', securityHeadersMiddleware);
  app.use('/api/*', async (c, next) => {
    c.set('services', resolveServices(c));
    await next();
  });

  const apiRoutes = app
    .get('/api/health', (c) => {
      const services = c.get('services');
      return c.json({
        ok: true as const,
        runtime: services.runtime,
        capabilities: {
          email: Boolean(services.emailProvider),
          webPush: Boolean(services.webPushSender),
        },
      });
    })
    .get('/api/push/vapid-public-key', (c) => {
      const services = c.get('services');
      return c.json({
        publicKey: services.webPushSender?.publicKey ?? null,
      });
    })
    .route('/api/draws', drawsRoute)
    .route('/api/manage', manageRoute)
    .route('/api/p', participantRoute);

  return apiRoutes;
}

export type AppType = ReturnType<typeof createApp>;
