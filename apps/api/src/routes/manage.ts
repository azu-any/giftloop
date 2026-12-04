import {
  createExclusionSchema,
  createParticipantSchema,
  emergencyRevealSchema,
  MAX_PARTICIPANTS,
  MIN_PARTICIPANTS,
  resetDrawSchema,
  unlockDrawSchema,
  updateDrawSchema,
  updateParticipantSchema,
} from '@onlinedraw/shared';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { type Context, Hono } from 'hono';
import { getCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';
import {
  type AppEnv,
  getNow,
  getRequestOrigin,
  isHttpsRequest,
  unlockCookieName,
} from '../context.js';
import {
  type DrawRow,
  draws,
  type ExclusionRow,
  exclusions,
  type ParticipantRow,
  participants,
  pushSubscriptions,
  qaMessages,
  type WishlistItemRow,
  wishlistItems,
} from '../db/schema.js';
import {
  generateDerangement,
  ImpossibleDrawError,
} from '../domain/derangement.js';
import {
  computeExpiresAt,
  generateId,
  generateInviteToken,
  sha256Hex,
  signAdminUnlockCookie,
  verifyAdminUnlockCookie,
  verifyPasscode,
} from '../domain/tokens.js';
import { sendParticipantInviteEmail } from '../notifications/dispatcher.js';

const sendEmailsBodySchema = z
  .object({
    participantId: z.string().min(1).optional(),
    locale: z.enum(['en', 'es']).optional(),
  })
  .optional();

function serializeAdminWishlistItem(item: WishlistItemRow) {
  return {
    id: item.id,
    title: item.title,
    url: item.url,
    priceHint: item.priceHint,
    notes: item.notes,
    sortOrder: item.sortOrder,
  };
}

function serializeAdminParticipant(
  p: ParticipantRow,
  items: WishlistItemRow[] = [],
) {
  return {
    id: p.id,
    name: p.name,
    email: p.email,
    phone: p.phone,
    inviteToken: p.inviteToken,
    viewedAt: p.viewedAt,
    wishlistUpdatedAt: p.wishlistUpdatedAt,
    wishlistItems: items.map(serializeAdminWishlistItem),
    createdAt: p.createdAt,
  };
}

function serializeExclusion(e: ExclusionRow) {
  return {
    id: e.id,
    participantId: e.participantId,
    excludedParticipantId: e.excludedParticipantId,
  };
}

function serializeAdminDraw(d: DrawRow) {
  return {
    id: d.id,
    name: d.name,
    budget: d.budget,
    eventDate: d.eventDate,
    notes: d.notes,
    status: d.status,
    drawnAt: d.drawnAt,
    emergencyRevealedAt: d.emergencyRevealedAt,
    expiresAt: d.expiresAt,
    createdAt: d.createdAt,
    hasPasscode: d.adminPasscodeHash !== null,
  };
}

async function resolveDrawByAdminToken(c: Context<AppEnv>): Promise<
  | { ok: true; draw: DrawRow; unlocked: boolean }
  | { ok: false; status: 404 | 410; message: string }
> {
  const adminToken = c.req.param('adminToken');
  if (!adminToken) {
    return { ok: false, status: 404, message: 'Draw not found' };
  }

  const services = c.get('services');
  const hash = await sha256Hex(adminToken);

  const [draw] = await services.db
    .select()
    .from(draws)
    .where(eq(draws.adminTokenHash, hash))
    .limit(1);

  if (!draw) {
    return { ok: false, status: 404, message: 'Draw not found' };
  }

  const now = getNow(services);
  if (draw.expiresAt < now) {
    return { ok: false, status: 410, message: 'This draw has expired' };
  }

  if (!draw.adminPasscodeHash) {
    return { ok: true, draw, unlocked: true };
  }

  const cookieVal = getCookie(c, unlockCookieName(draw.id));
  const unlocked = cookieVal
    ? await verifyAdminUnlockCookie(cookieVal, draw.id, services.sessionSecret, now)
    : false;

  return { ok: true, draw, unlocked };
}

export const manageRoute = new Hono<AppEnv>()
  .get('/:adminToken', async (c) => {
    const resolved = await resolveDrawByAdminToken(c);
    if (!resolved.ok) {
      return c.json({ error: resolved.message }, resolved.status);
    }

    const { draw, unlocked } = resolved;
    if (!unlocked) {
      return c.json(
        {
          locked: true as const,
          draw: {
            id: draw.id,
            name: draw.name,
            status: draw.status,
            expiresAt: draw.expiresAt,
            hasPasscode: true,
          },
        },
        200,
      );
    }

    const services = c.get('services');
    const roster = await services.db
      .select()
      .from(participants)
      .where(eq(participants.drawId, draw.id))
      .orderBy(asc(participants.createdAt));

    const itemsByParticipant = new Map<string, WishlistItemRow[]>();
    if (roster.length > 0) {
      const allItems = await services.db
        .select()
        .from(wishlistItems)
        .where(
          inArray(
            wishlistItems.participantId,
            roster.map((p) => p.id),
          ),
        )
        .orderBy(asc(wishlistItems.sortOrder), asc(wishlistItems.createdAt));

      for (const item of allItems) {
        const list = itemsByParticipant.get(item.participantId) ?? [];
        list.push(item);
        itemsByParticipant.set(item.participantId, list);
      }
    }

    const drawExclusions = await services.db
      .select()
      .from(exclusions)
      .where(eq(exclusions.drawId, draw.id))
      .orderBy(asc(exclusions.createdAt));

    return c.json(
      {
        locked: false as const,
        draw: serializeAdminDraw(draw),
        participants: roster.map((p) =>
          serializeAdminParticipant(p, itemsByParticipant.get(p.id) ?? []),
        ),
        exclusions: drawExclusions.map(serializeExclusion),
        capabilities: {
          email: Boolean(services.emailProvider),
          webPush: Boolean(services.webPushSender),
        },
      },
      200,
    );
  })
  .post('/:adminToken/unlock', async (c) => {
    const resolved = await resolveDrawByAdminToken(c);
    if (!resolved.ok) {
      return c.json({ error: resolved.message }, resolved.status);
    }

    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }

    const parsed = unlockDrawSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid input' },
        400,
      );
    }

    const { draw } = resolved;
    if (!draw.adminPasscodeHash) {
      return c.json({ unlocked: true }, 200);
    }

    const valid = await verifyPasscode(parsed.data.passcode, draw.adminPasscodeHash);
    if (!valid) {
      return c.json({ error: 'Incorrect passcode' }, 401);
    }

    const services = c.get('services');
    const now = getNow(services);
    const signedCookie = await signAdminUnlockCookie(
      draw.id,
      services.sessionSecret,
      undefined,
      now,
    );

    setCookie(c, unlockCookieName(draw.id), signedCookie, {
      httpOnly: true,
      sameSite: 'Strict',
      secure: isHttpsRequest(c),
      path: '/api/manage',
      maxAge: 7 * 24 * 60 * 60,
    });

    return c.json({ unlocked: true }, 200);
  })
  .patch('/:adminToken', async (c) => {
    const resolved = await resolveDrawByAdminToken(c);
    if (!resolved.ok) {
      return c.json({ error: resolved.message }, resolved.status);
    }
    if (!resolved.unlocked) {
      return c.json({ error: 'Passcode required', code: 'PASSCODE_REQUIRED' }, 401);
    }

    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }

    const parsed = updateDrawSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid input' },
        400,
      );
    }

    const { draw } = resolved;
    const services = c.get('services');

    const nextEventDate =
      parsed.data.eventDate !== undefined ? parsed.data.eventDate : draw.eventDate;
    const nextExpiresAt =
      parsed.data.eventDate !== undefined
        ? computeExpiresAt(nextEventDate, draw.createdAt)
        : draw.expiresAt;

    const updates: Partial<typeof draws.$inferInsert> = {
      name: parsed.data.name ?? draw.name,
      budget: parsed.data.budget !== undefined ? parsed.data.budget : draw.budget,
      eventDate: nextEventDate,
      notes: parsed.data.notes !== undefined ? parsed.data.notes : draw.notes,
      expiresAt: nextExpiresAt,
    };

    const [updated] = await services.db
      .update(draws)
      .set(updates)
      .where(eq(draws.id, draw.id))
      .returning();

    return c.json({ draw: serializeAdminDraw(updated!) }, 200);
  })
  .post('/:adminToken/participants', async (c) => {
    const resolved = await resolveDrawByAdminToken(c);
    if (!resolved.ok) {
      return c.json({ error: resolved.message }, resolved.status);
    }
    if (!resolved.unlocked) {
      return c.json({ error: 'Passcode required', code: 'PASSCODE_REQUIRED' }, 401);
    }

    const { draw } = resolved;
    if (draw.status !== 'draft') {
      return c.json(
        { error: 'Participants are locked after the draw is completed' },
        409,
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }

    const parsed = createParticipantSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid input' },
        400,
      );
    }

    const services = c.get('services');
    const existing = await services.db
      .select({ id: participants.id })
      .from(participants)
      .where(eq(participants.drawId, draw.id));

    if (existing.length >= MAX_PARTICIPANTS) {
      return c.json(
        { error: `Maximum of ${MAX_PARTICIPANTS} participants reached` },
        400,
      );
    }

    const now = getNow(services);
    const [created] = await services.db
      .insert(participants)
      .values({
        id: generateId(),
        drawId: draw.id,
        name: parsed.data.name,
        email: parsed.data.email ?? null,
        phone: parsed.data.phone ?? null,
        inviteToken: generateInviteToken(),
        createdAt: now,
      })
      .returning();

    return c.json({ participant: serializeAdminParticipant(created!) }, 201);
  })
  .patch('/:adminToken/participants/:participantId', async (c) => {
    const resolved = await resolveDrawByAdminToken(c);
    if (!resolved.ok) {
      return c.json({ error: resolved.message }, resolved.status);
    }
    if (!resolved.unlocked) {
      return c.json({ error: 'Passcode required', code: 'PASSCODE_REQUIRED' }, 401);
    }

    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }

    const parsed = updateParticipantSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid input' },
        400,
      );
    }

    const { draw } = resolved;
    const participantId = c.req.param('participantId');
    const services = c.get('services');

    const [existing] = await services.db
      .select()
      .from(participants)
      .where(
        and(eq(participants.id, participantId), eq(participants.drawId, draw.id)),
      )
      .limit(1);

    if (!existing) {
      return c.json({ error: 'Participant not found' }, 404);
    }

    if (draw.status !== 'draft' && parsed.data.name && parsed.data.name !== existing.name) {
      return c.json(
        { error: 'Participant names cannot be changed after the draw is completed' },
        409,
      );
    }

    const [updated] = await services.db
      .update(participants)
      .set({
        name: parsed.data.name ?? existing.name,
        email: parsed.data.email !== undefined ? parsed.data.email : existing.email,
        phone: parsed.data.phone !== undefined ? parsed.data.phone : existing.phone,
      })
      .where(eq(participants.id, existing.id))
      .returning();

    return c.json({ participant: serializeAdminParticipant(updated!) }, 200);
  })
  .delete('/:adminToken/participants/:participantId', async (c) => {
    const resolved = await resolveDrawByAdminToken(c);
    if (!resolved.ok) {
      return c.json({ error: resolved.message }, resolved.status);
    }
    if (!resolved.unlocked) {
      return c.json({ error: 'Passcode required', code: 'PASSCODE_REQUIRED' }, 401);
    }

    const { draw } = resolved;
    if (draw.status !== 'draft') {
      return c.json(
        { error: 'Participants cannot be removed after the draw is completed' },
        409,
      );
    }

    const participantId = c.req.param('participantId');
    const services = c.get('services');

    const deleted = await services.db
      .delete(participants)
      .where(
        and(eq(participants.id, participantId), eq(participants.drawId, draw.id)),
      )
      .returning({ id: participants.id });

    if (deleted.length === 0) {
      return c.json({ error: 'Participant not found' }, 404);
    }

    return c.json({ deleted: true }, 200);
  })
  .post('/:adminToken/exclusions', async (c) => {
    const resolved = await resolveDrawByAdminToken(c);
    if (!resolved.ok) {
      return c.json({ error: resolved.message }, resolved.status);
    }
    if (!resolved.unlocked) {
      return c.json({ error: 'Passcode required', code: 'PASSCODE_REQUIRED' }, 401);
    }

    const { draw } = resolved;
    if (draw.status !== 'draft') {
      return c.json(
        { error: 'Exclusion rules cannot be changed after the draw is completed' },
        409,
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }

    const parsed = createExclusionSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid exclusion rule' },
        400,
      );
    }

    const services = c.get('services');
    const matchedParticipants = await services.db
      .select({ id: participants.id })
      .from(participants)
      .where(
        and(
          eq(participants.drawId, draw.id),
          inArray(participants.id, [
            parsed.data.participantId,
            parsed.data.excludedParticipantId,
          ]),
        ),
      );

    if (matchedParticipants.length < 2) {
      return c.json({ error: 'Both participants must belong to this draw' }, 404);
    }

    const now = getNow(services);
    const pairs = [
      {
        id: generateId(),
        drawId: draw.id,
        participantId: parsed.data.participantId,
        excludedParticipantId: parsed.data.excludedParticipantId,
        createdAt: now,
      },
      ...(parsed.data.mutual
        ? [
            {
              id: generateId(),
              drawId: draw.id,
              participantId: parsed.data.excludedParticipantId,
              excludedParticipantId: parsed.data.participantId,
              createdAt: now,
            },
          ]
        : []),
    ];

    for (const pair of pairs) {
      await services.db
        .insert(exclusions)
        .values(pair)
        .onConflictDoNothing({
          target: [
            exclusions.drawId,
            exclusions.participantId,
            exclusions.excludedParticipantId,
          ],
        });
    }

    const updatedExclusions = await services.db
      .select()
      .from(exclusions)
      .where(eq(exclusions.drawId, draw.id))
      .orderBy(asc(exclusions.createdAt));

    return c.json(
      { exclusions: updatedExclusions.map(serializeExclusion) },
      201,
    );
  })
  .delete('/:adminToken/exclusions/:exclusionId', async (c) => {
    const resolved = await resolveDrawByAdminToken(c);
    if (!resolved.ok) {
      return c.json({ error: resolved.message }, resolved.status);
    }
    if (!resolved.unlocked) {
      return c.json({ error: 'Passcode required', code: 'PASSCODE_REQUIRED' }, 401);
    }

    const { draw } = resolved;
    if (draw.status !== 'draft') {
      return c.json(
        { error: 'Exclusion rules cannot be changed after the draw is completed' },
        409,
      );
    }

    const exclusionId = c.req.param('exclusionId');
    const removeMutual = c.req.query('mutual') === 'true';
    const services = c.get('services');

    const [existing] = await services.db
      .select()
      .from(exclusions)
      .where(and(eq(exclusions.id, exclusionId), eq(exclusions.drawId, draw.id)))
      .limit(1);

    if (!existing) {
      return c.json({ error: 'Exclusion rule not found' }, 404);
    }

    await services.db.delete(exclusions).where(eq(exclusions.id, existing.id));

    if (removeMutual) {
      await services.db
        .delete(exclusions)
        .where(
          and(
            eq(exclusions.drawId, draw.id),
            eq(exclusions.participantId, existing.excludedParticipantId),
            eq(exclusions.excludedParticipantId, existing.participantId),
          ),
        );
    }

    const remaining = await services.db
      .select()
      .from(exclusions)
      .where(eq(exclusions.drawId, draw.id))
      .orderBy(asc(exclusions.createdAt));

    return c.json({ deleted: true, exclusions: remaining.map(serializeExclusion) }, 200);
  })
  .post('/:adminToken/draw', async (c) => {
    const resolved = await resolveDrawByAdminToken(c);
    if (!resolved.ok) {
      return c.json({ error: resolved.message }, resolved.status);
    }
    if (!resolved.unlocked) {
      return c.json({ error: 'Passcode required', code: 'PASSCODE_REQUIRED' }, 401);
    }

    const { draw } = resolved;
    if (draw.status !== 'draft') {
      return c.json({ error: 'Draw has already been completed' }, 409);
    }

    const services = c.get('services');
    const roster = await services.db
      .select()
      .from(participants)
      .where(eq(participants.drawId, draw.id))
      .orderBy(asc(participants.createdAt));

    if (roster.length < MIN_PARTICIPANTS) {
      return c.json(
        {
          error: `Add at least ${MIN_PARTICIPANTS} participants before running the draw`,
        },
        400,
      );
    }

    const drawExclusions = await services.db
      .select()
      .from(exclusions)
      .where(eq(exclusions.drawId, draw.id));

    let assignments: Map<string, string>;
    try {
      assignments = generateDerangement(
        roster.map((p) => p.id),
        { exclusions: drawExclusions },
      );
    } catch (err) {
      if (err instanceof ImpossibleDrawError) {
        return c.json(
          { error: err.message, code: 'IMPOSSIBLE_DRAW' },
          400,
        );
      }
      throw err;
    }
    const now = getNow(services);

    for (const [giverId, recipientId] of assignments.entries()) {
      await services.db
        .update(participants)
        .set({ assignedToId: recipientId })
        .where(eq(participants.id, giverId));
    }

    await services.db
      .update(draws)
      .set({
        status: 'drawn',
        drawnAt: now,
      })
      .where(eq(draws.id, draw.id));

    return c.json(
      {
        status: 'drawn' as const,
        drawnAt: now,
        participantCount: roster.length,
      },
      200,
    );
  })
  .post('/:adminToken/send-emails', async (c) => {
    const resolved = await resolveDrawByAdminToken(c);
    if (!resolved.ok) {
      return c.json({ error: resolved.message }, resolved.status);
    }
    if (!resolved.unlocked) {
      return c.json({ error: 'Passcode required', code: 'PASSCODE_REQUIRED' }, 401);
    }

    const services = c.get('services');
    if (!services.emailProvider) {
      return c.json({ error: 'Email provider is not configured on this server' }, 501);
    }

    const { draw } = resolved;
    if (draw.status !== 'drawn') {
      return c.json({ error: 'Run the draw before sending invite emails' }, 409);
    }

    let rawBody: unknown = undefined;
    try {
      const text = await c.req.text();
      if (text.trim()) {
        rawBody = JSON.parse(text);
      }
    } catch {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }

    const parsed = sendEmailsBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json({ error: 'Invalid request body' }, 400);
    }

    const targetId = parsed.data?.participantId;
    const roster = await services.db
      .select()
      .from(participants)
      .where(
        targetId
          ? and(eq(participants.drawId, draw.id), eq(participants.id, targetId))
          : eq(participants.drawId, draw.id),
      );

    if (targetId && roster.length === 0) {
      return c.json({ error: 'Participant not found' }, 404);
    }

    const origin = getRequestOrigin(c);
    let sent = 0;
    let skipped = 0;
    let failed = 0;

    for (const person of roster) {
      if (!person.email) {
        skipped += 1;
        continue;
      }

      try {
        await sendParticipantInviteEmail(services.emailProvider, {
          to: person.email,
          participantName: person.name,
          drawName: draw.name,
          magicUrl: `${origin}/p/${person.inviteToken}`,
          budget: draw.budget,
          eventDate: draw.eventDate,
          locale: parsed.data?.locale,
        });
        sent += 1;
      } catch (err) {
        console.error('Failed to send invite email:', err);
        failed += 1;
      }
    }

    return c.json({ sent, skipped, failed }, 200);
  })
  .post('/:adminToken/emergency-reveal', async (c) => {
    const resolved = await resolveDrawByAdminToken(c);
    if (!resolved.ok) {
      return c.json({ error: resolved.message }, resolved.status);
    }
    if (!resolved.unlocked) {
      return c.json({ error: 'Passcode required', code: 'PASSCODE_REQUIRED' }, 401);
    }

    const { draw } = resolved;
    if (draw.status !== 'drawn') {
      return c.json({ error: 'Draw has not been run yet' }, 409);
    }

    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }

    const parsed = emergencyRevealSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        { error: 'Confirmation phrase does not match exactly' },
        400,
      );
    }

    const services = c.get('services');
    const now = getNow(services);
    const revealedAt = draw.emergencyRevealedAt ?? now;

    if (draw.emergencyRevealedAt === null) {
      await services.db
        .update(draws)
        .set({ emergencyRevealedAt: revealedAt })
        .where(eq(draws.id, draw.id));
    }

    const roster = await services.db
      .select()
      .from(participants)
      .where(eq(participants.drawId, draw.id))
      .orderBy(asc(participants.createdAt));

    const byId = new Map(roster.map((p) => [p.id, p]));
    const matches = roster.map((giver) => {
      const recipient = giver.assignedToId ? byId.get(giver.assignedToId) : null;
      return {
        giverId: giver.id,
        giverName: giver.name,
        recipientId: recipient?.id ?? null,
        recipientName: recipient?.name ?? 'Unknown',
      };
    });

    return c.json({ emergencyRevealedAt: revealedAt, matches }, 200);
  })
  .post('/:adminToken/reset', async (c) => {
    const resolved = await resolveDrawByAdminToken(c);
    if (!resolved.ok) {
      return c.json({ error: resolved.message }, resolved.status);
    }
    if (!resolved.unlocked) {
      return c.json({ error: 'Passcode required', code: 'PASSCODE_REQUIRED' }, 401);
    }

    const { draw } = resolved;
    if (draw.status !== 'drawn') {
      return c.json({ error: 'Draw is already in draft state' }, 409);
    }

    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }

    const parsed = resetDrawSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        { error: 'Confirmation phrase does not match exactly' },
        400,
      );
    }

    const services = c.get('services');
    const roster = await services.db
      .select()
      .from(participants)
      .where(eq(participants.drawId, draw.id))
      .orderBy(asc(participants.createdAt));

    const participantIds = roster.map((p) => p.id);
    if (participantIds.length > 0) {
      await services.db
        .delete(pushSubscriptions)
        .where(inArray(pushSubscriptions.participantId, participantIds));
    }
    await services.db.delete(qaMessages).where(eq(qaMessages.drawId, draw.id));

    const updatedRoster: ParticipantRow[] = [];
    for (const person of roster) {
      const [updated] = await services.db
        .update(participants)
        .set({
          assignedToId: null,
          viewedAt: null,
          lastNotifiedGiverAt: null,
          inviteToken: generateInviteToken(),
        })
        .where(eq(participants.id, person.id))
        .returning();
      if (updated) {
        updatedRoster.push(updated);
      }
    }

    await services.db
      .update(draws)
      .set({
        status: 'draft',
        drawnAt: null,
        emergencyRevealedAt: null,
      })
      .where(eq(draws.id, draw.id));

    return c.json(
      {
        status: 'draft' as const,
        participants: updatedRoster.map((p) => serializeAdminParticipant(p)),
      },
      200,
    );
  });
