import {
  createQaMessageSchema,
  MAX_QA_MESSAGES_PER_THREAD,
  pushSubscriptionSchema,
  saveWishlistSchema,
} from '@onlinedraw/shared';
import { and, asc, eq } from 'drizzle-orm';
import { type Context, Hono } from 'hono';
import { z } from 'zod';
import { type AppEnv, getNow, getRequestOrigin } from '../context.js';
import {
  type DrawRow,
  draws,
  type ParticipantRow,
  participants,
  pushSubscriptions,
  type QaMessageRow,
  qaMessages,
  type WishlistItemRow,
  wishlistItems,
} from '../db/schema.js';
import { generateId } from '../domain/tokens.js';
import {
  notifyGiverOfWishlistUpdate,
  notifyParticipantOfQaMessage,
} from '../notifications/dispatcher.js';

const deletePushBodySchema = z
  .object({
    endpoint: z.string().min(1).optional(),
  })
  .optional();

function serializeWishlistItem(item: WishlistItemRow) {
  return {
    id: item.id,
    title: item.title,
    url: item.url,
    priceHint: item.priceHint,
    notes: item.notes,
    sortOrder: item.sortOrder,
  };
}

function serializeQaMessage(msg: QaMessageRow) {
  return {
    id: msg.id,
    senderRole: msg.senderRole,
    body: msg.body,
    createdAt: msg.createdAt,
  };
}

async function resolveParticipantByToken(c: Context<AppEnv>): Promise<
  | { ok: true; participant: ParticipantRow; draw: DrawRow }
  | { ok: false; status: 404 | 410; message: string }
> {
  const token = c.req.param('token');
  if (!token) {
    return { ok: false, status: 404, message: 'Invite link not found' };
  }

  const services = c.get('services');
  const [participant] = await services.db
    .select()
    .from(participants)
    .where(eq(participants.inviteToken, token))
    .limit(1);

  if (!participant) {
    return { ok: false, status: 404, message: 'Invite link not found' };
  }

  const [draw] = await services.db
    .select()
    .from(draws)
    .where(eq(draws.id, participant.drawId))
    .limit(1);

  if (!draw) {
    return { ok: false, status: 404, message: 'Draw not found' };
  }

  const now = getNow(services);
  if (draw.expiresAt < now) {
    return { ok: false, status: 410, message: 'This draw has expired' };
  }

  return { ok: true, participant, draw };
}

async function loadMatchDetails(
  c: Context<AppEnv>,
  assignedToId: string | null,
) {
  if (!assignedToId) return null;
  const services = c.get('services');

  const [recipient] = await services.db
    .select()
    .from(participants)
    .where(eq(participants.id, assignedToId))
    .limit(1);

  if (!recipient) return null;

  const items = await services.db
    .select()
    .from(wishlistItems)
    .where(eq(wishlistItems.participantId, recipient.id))
    .orderBy(asc(wishlistItems.sortOrder), asc(wishlistItems.createdAt));

  const thread = await services.db
    .select()
    .from(qaMessages)
    .where(
      and(
        eq(qaMessages.drawId, recipient.drawId),
        eq(qaMessages.recipientId, recipient.id),
      ),
    )
    .orderBy(asc(qaMessages.createdAt));

  return {
    name: recipient.name,
    wishlistUpdatedAt: recipient.wishlistUpdatedAt,
    wishlistItems: items.map(serializeWishlistItem),
    qaMessages: thread.map(serializeQaMessage),
  };
}

export const participantRoute = new Hono<AppEnv>()
  .get('/:token', async (c) => {
    const resolved = await resolveParticipantByToken(c);
    if (!resolved.ok) {
      return c.json({ error: resolved.message }, resolved.status);
    }

    const { participant, draw } = resolved;
    const services = c.get('services');

    const myItems = await services.db
      .select()
      .from(wishlistItems)
      .where(eq(wishlistItems.participantId, participant.id))
      .orderBy(asc(wishlistItems.sortOrder), asc(wishlistItems.createdAt));

    const myQa = await services.db
      .select()
      .from(qaMessages)
      .where(
        and(
          eq(qaMessages.drawId, draw.id),
          eq(qaMessages.recipientId, participant.id),
        ),
      )
      .orderBy(asc(qaMessages.createdAt));

    const existingSubs = await services.db
      .select({ id: pushSubscriptions.id })
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.participantId, participant.id))
      .limit(1);

    const hasMatch = draw.status === 'drawn' && participant.assignedToId !== null;
    // Only expose the match name & wish list after the participant unwraps/reveals
    const match =
      hasMatch && participant.viewedAt !== null
        ? await loadMatchDetails(c, participant.assignedToId)
        : null;

    return c.json(
      {
        draw: {
          id: draw.id,
          name: draw.name,
          budget: draw.budget,
          eventDate: draw.eventDate,
          notes: draw.notes,
          status: draw.status,
          expiresAt: draw.expiresAt,
        },
        self: {
          id: participant.id,
          name: participant.name,
          viewedAt: participant.viewedAt,
          wishlistUpdatedAt: participant.wishlistUpdatedAt,
          wishlistItems: myItems.map(serializeWishlistItem),
          qaMessages: myQa.map(serializeQaMessage),
        },
        hasMatch,
        match,
        isPushSubscribed: existingSubs.length > 0,
        capabilities: {
          webPush: Boolean(services.webPushSender),
        },
      },
      200,
    );
  })
  .post('/:token/reveal', async (c) => {
    const resolved = await resolveParticipantByToken(c);
    if (!resolved.ok) {
      return c.json({ error: resolved.message }, resolved.status);
    }

    const { participant, draw } = resolved;
    if (draw.status !== 'drawn' || !participant.assignedToId) {
      return c.json({ error: 'The draw has not been completed yet' }, 409);
    }

    const services = c.get('services');
    const now = getNow(services);
    const viewedAt = participant.viewedAt ?? now;

    if (participant.viewedAt === null) {
      await services.db
        .update(participants)
        .set({ viewedAt })
        .where(eq(participants.id, participant.id));
    }

    const match = await loadMatchDetails(c, participant.assignedToId);
    if (!match) {
      return c.json({ error: 'Assigned recipient not found' }, 404);
    }

    return c.json({ viewedAt, match }, 200);
  })
  .put('/:token/wishlist', async (c) => {
    const resolved = await resolveParticipantByToken(c);
    if (!resolved.ok) {
      return c.json({ error: resolved.message }, resolved.status);
    }

    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }

    const parsed = saveWishlistSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        {
          error: parsed.error.issues[0]?.message ?? 'Invalid wish list input',
          issues: parsed.error.issues,
        },
        400,
      );
    }

    const { participant, draw } = resolved;
    const services = c.get('services');
    const now = getNow(services);

    await services.db
      .delete(wishlistItems)
      .where(eq(wishlistItems.participantId, participant.id));

    const insertedItems: WishlistItemRow[] = [];
    if (parsed.data.items.length > 0) {
      const rowsToInsert = parsed.data.items.map((item, idx) => ({
        id: item.id ?? generateId(),
        participantId: participant.id,
        title: item.title,
        url: item.url ?? null,
        priceHint: item.priceHint ?? null,
        notes: item.notes ?? null,
        sortOrder: idx,
        createdAt: now,
        updatedAt: now,
      }));

      const saved = await services.db
        .insert(wishlistItems)
        .values(rowsToInsert)
        .returning();
      insertedItems.push(...saved);
    }

    const hasItems = insertedItems.length > 0;
    const nextWishlistUpdatedAt = hasItems ? now : null;

    await services.db
      .update(participants)
      .set({ wishlistUpdatedAt: nextWishlistUpdatedAt })
      .where(eq(participants.id, participant.id));

    let notification = {
      notified: false,
      pushSent: 0,
      emailSent: false,
      skippedCooldown: false,
    };

    if (draw.status === 'drawn' && parsed.data.notifySanta && hasItems) {
      notification = await notifyGiverOfWishlistUpdate(
        services.db,
        {
          emailProvider: services.emailProvider,
          webPushSender: services.webPushSender,
        },
        {
          drawId: draw.id,
          drawName: draw.name,
          recipientId: participant.id,
          recipientName: participant.name,
          lastNotifiedGiverAt: participant.lastNotifiedGiverAt,
          appUrl: getRequestOrigin(c),
          locale: parsed.data.locale,
          now,
        },
      );
    }

    return c.json(
      {
        wishlistUpdatedAt: nextWishlistUpdatedAt,
        wishlistItems: insertedItems
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map(serializeWishlistItem),
        notification,
      },
      200,
    );
  })
  .post('/:token/push-subscribe', async (c) => {
    const resolved = await resolveParticipantByToken(c);
    if (!resolved.ok) {
      return c.json({ error: resolved.message }, resolved.status);
    }

    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }

    const parsed = pushSubscriptionSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid push subscription' },
        400,
      );
    }

    const { participant } = resolved;
    const services = c.get('services');
    const now = getNow(services);

    await services.db
      .insert(pushSubscriptions)
      .values({
        id: generateId(),
        participantId: participant.id,
        endpoint: parsed.data.endpoint,
        p256dh: parsed.data.keys.p256dh,
        auth: parsed.data.keys.auth,
        createdAt: now,
      })
      .onConflictDoUpdate({
        target: [pushSubscriptions.participantId, pushSubscriptions.endpoint],
        set: {
          p256dh: parsed.data.keys.p256dh,
          auth: parsed.data.keys.auth,
        },
      });

    return c.json({ subscribed: true }, 201);
  })
  .delete('/:token/push-subscribe', async (c) => {
    const resolved = await resolveParticipantByToken(c);
    if (!resolved.ok) {
      return c.json({ error: resolved.message }, resolved.status);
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

    const parsed = deletePushBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json({ error: 'Invalid request body' }, 400);
    }

    const { participant } = resolved;
    const services = c.get('services');
    const endpoint = parsed.data?.endpoint;

    await services.db
      .delete(pushSubscriptions)
      .where(
        endpoint
          ? and(
              eq(pushSubscriptions.participantId, participant.id),
              eq(pushSubscriptions.endpoint, endpoint),
            )
          : eq(pushSubscriptions.participantId, participant.id),
      );

    return c.json({ subscribed: false }, 200);
  })
  .post('/:token/qa/match', async (c) => {
    const resolved = await resolveParticipantByToken(c);
    if (!resolved.ok) {
      return c.json({ error: resolved.message }, resolved.status);
    }

    const { participant, draw } = resolved;
    if (draw.status !== 'drawn' || !participant.assignedToId) {
      return c.json({ error: 'The draw has not been completed yet' }, 409);
    }
    if (participant.viewedAt === null) {
      return c.json({ error: 'Reveal your match before sending a question' }, 409);
    }

    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }

    const parsed = createQaMessageSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid message' },
        400,
      );
    }

    const services = c.get('services');
    const [recipient] = await services.db
      .select()
      .from(participants)
      .where(eq(participants.id, participant.assignedToId))
      .limit(1);

    if (!recipient) {
      return c.json({ error: 'Assigned recipient not found' }, 404);
    }

    const existing = await services.db
      .select({ id: qaMessages.id })
      .from(qaMessages)
      .where(
        and(
          eq(qaMessages.drawId, draw.id),
          eq(qaMessages.recipientId, recipient.id),
        ),
      );

    if (existing.length >= MAX_QA_MESSAGES_PER_THREAD) {
      return c.json(
        { error: `Maximum of ${MAX_QA_MESSAGES_PER_THREAD} messages reached` },
        400,
      );
    }

    const now = getNow(services);
    const [created] = await services.db
      .insert(qaMessages)
      .values({
        id: generateId(),
        drawId: draw.id,
        recipientId: recipient.id,
        senderRole: 'santa',
        body: parsed.data.body,
        createdAt: now,
      })
      .returning();

    const notification = await notifyParticipantOfQaMessage(
      services.db,
      {
        emailProvider: services.emailProvider,
        webPushSender: services.webPushSender,
      },
      {
        targetParticipant: recipient,
        drawName: draw.name,
        senderRole: 'santa',
        recipientName: recipient.name,
        messageBody: parsed.data.body,
        appUrl: getRequestOrigin(c),
        locale: parsed.data.locale,
      },
    );

    return c.json({ message: serializeQaMessage(created!), notification }, 201);
  })
  .post('/:token/qa/self', async (c) => {
    const resolved = await resolveParticipantByToken(c);
    if (!resolved.ok) {
      return c.json({ error: resolved.message }, resolved.status);
    }

    const { participant, draw } = resolved;
    if (draw.status !== 'drawn') {
      return c.json({ error: 'The draw has not been completed yet' }, 409);
    }

    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }

    const parsed = createQaMessageSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid message' },
        400,
      );
    }

    const services = c.get('services');
    const existing = await services.db
      .select({ id: qaMessages.id })
      .from(qaMessages)
      .where(
        and(
          eq(qaMessages.drawId, draw.id),
          eq(qaMessages.recipientId, participant.id),
        ),
      );

    if (existing.length >= MAX_QA_MESSAGES_PER_THREAD) {
      return c.json(
        { error: `Maximum of ${MAX_QA_MESSAGES_PER_THREAD} messages reached` },
        400,
      );
    }

    const now = getNow(services);
    const [created] = await services.db
      .insert(qaMessages)
      .values({
        id: generateId(),
        drawId: draw.id,
        recipientId: participant.id,
        senderRole: 'recipient',
        body: parsed.data.body,
        createdAt: now,
      })
      .returning();

    const [giver] = await services.db
      .select()
      .from(participants)
      .where(
        and(
          eq(participants.drawId, draw.id),
          eq(participants.assignedToId, participant.id),
        ),
      )
      .limit(1);

    const notification = giver
      ? await notifyParticipantOfQaMessage(
          services.db,
          {
            emailProvider: services.emailProvider,
            webPushSender: services.webPushSender,
          },
          {
            targetParticipant: giver,
            drawName: draw.name,
            senderRole: 'recipient',
            recipientName: participant.name,
            messageBody: parsed.data.body,
            appUrl: getRequestOrigin(c),
            locale: parsed.data.locale,
          },
        )
      : { notified: false, pushSent: 0, emailSent: false };

    return c.json({ message: serializeQaMessage(created!), notification }, 201);
  });
