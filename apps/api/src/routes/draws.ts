import { createDrawSchema } from '@onlinedraw/shared';
import { Hono } from 'hono';
import { setCookie } from 'hono/cookie';
import {
  type AppEnv,
  getNow,
  isHttpsRequest,
  unlockCookieName,
} from '../context.js';
import { draws } from '../db/schema.js';
import {
  computeExpiresAt,
  generateAdminToken,
  generateId,
  hashPasscode,
  sha256Hex,
  signAdminUnlockCookie,
} from '../domain/tokens.js';

export const drawsRoute = new Hono<AppEnv>().post('/', async (c) => {
  let rawBody: unknown;
  try {
    rawBody = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }

  const parsed = createDrawSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json(
      {
        error: parsed.error.issues[0]?.message ?? 'Invalid input',
        issues: parsed.error.issues,
      },
      400,
    );
  }

  const services = c.get('services');
  const now = getNow(services);
  const drawId = generateId();
  const adminToken = generateAdminToken();
  const adminTokenHash = await sha256Hex(adminToken);
  const adminPasscodeHash = parsed.data.passcode
    ? await hashPasscode(parsed.data.passcode)
    : null;
  const expiresAt = computeExpiresAt(parsed.data.eventDate, now);

  await services.db.insert(draws).values({
    id: drawId,
    name: parsed.data.name,
    budget: parsed.data.budget ?? null,
    eventDate: parsed.data.eventDate ?? null,
    notes: parsed.data.notes ?? null,
    adminTokenHash,
    adminPasscodeHash,
    status: 'draft',
    expiresAt,
    createdAt: now,
  });

  if (adminPasscodeHash) {
    const signedCookie = await signAdminUnlockCookie(
      drawId,
      services.sessionSecret,
      undefined,
      now,
    );
    setCookie(c, unlockCookieName(drawId), signedCookie, {
      httpOnly: true,
      sameSite: 'Strict',
      secure: isHttpsRequest(c),
      path: '/api/manage',
      maxAge: 7 * 24 * 60 * 60,
    });
  }

  return c.json(
    {
      drawId,
      adminToken,
      expiresAt,
      hasPasscode: adminPasscodeHash !== null,
    },
    201,
  );
});
