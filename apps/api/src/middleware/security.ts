import type { MiddlewareHandler } from 'hono';

export const securityHeadersMiddleware: MiddlewareHandler = async (c, next) => {
  await next();

  c.header('Referrer-Policy', 'no-referrer');
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'DENY');

  const path = new URL(c.req.url).pathname;
  if (
    path.startsWith('/api/') ||
    path.startsWith('/manage/') ||
    path.startsWith('/p/')
  ) {
    c.header('X-Robots-Tag', 'noindex, nofollow');
    c.header('Cache-Control', 'no-store');
  }
};
