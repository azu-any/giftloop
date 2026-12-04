import {
  NOTIFICATION_COOLDOWN_MS,
  type SupportedLocale,
} from '@onlinedraw/shared';
import { and, eq } from 'drizzle-orm';
import type { AppDatabase } from '../db/client.js';
import { participants, pushSubscriptions } from '../db/schema.js';
import {
  renderInviteEmail,
  renderQaNotificationEmail,
  renderWishlistUpdateEmail,
} from './email-templates.js';
import type {
  EmailProvider,
  WebPushSender,
  WishlistNotifyResult,
} from './types.js';

export interface NotificationServices {
  emailProvider?: EmailProvider | null;
  webPushSender?: WebPushSender | null;
}

export async function sendParticipantInviteEmail(
  emailProvider: EmailProvider,
  params: {
    to: string;
    participantName: string;
    drawName: string;
    magicUrl: string;
    budget?: string | null;
    eventDate?: string | null;
    locale?: SupportedLocale;
  },
): Promise<void> {
  const rendered = renderInviteEmail({
    participantName: params.participantName,
    drawName: params.drawName,
    magicUrl: params.magicUrl,
    budget: params.budget,
    eventDate: params.eventDate,
    locale: params.locale,
  });

  await emailProvider.send({
    to: params.to,
    subject: rendered.subject,
    text: rendered.text,
    html: rendered.html,
  });
}

/**
 * Anonymously notifies the Secret Santa (giver) when their assigned recipient
 * updates their wish list. Enforces a cooldown window to prevent spam.
 */
export async function notifyGiverOfWishlistUpdate(
  db: AppDatabase,
  services: NotificationServices,
  params: {
    drawId: string;
    drawName: string;
    recipientId: string;
    recipientName: string;
    lastNotifiedGiverAt: number | null;
    appUrl: string;
    locale?: SupportedLocale;
    now?: number;
  },
): Promise<WishlistNotifyResult> {
  const now = params.now ?? Date.now();

  if (
    params.lastNotifiedGiverAt !== null &&
    now - params.lastNotifiedGiverAt < NOTIFICATION_COOLDOWN_MS
  ) {
    return {
      notified: false,
      pushSent: 0,
      emailSent: false,
      skippedCooldown: true,
    };
  }

  const [giver] = await db
    .select()
    .from(participants)
    .where(
      and(
        eq(participants.drawId, params.drawId),
        eq(participants.assignedToId, params.recipientId),
      ),
    )
    .limit(1);

  if (!giver) {
    return {
      notified: false,
      pushSent: 0,
      emailSent: false,
      skippedCooldown: false,
    };
  }

  const baseUrl = params.appUrl.replace(/\/+$/, '');
  const giverUrl = `${baseUrl}/p/${giver.inviteToken}`;
  let pushSent = 0;
  let emailSent = false;

  if (services.webPushSender) {
    const subs = await db
      .select()
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.participantId, giver.id));

    for (const sub of subs) {
      try {
        const res = await services.webPushSender.send(sub, {
          title: `${params.drawName}: Wish list updated!`,
          body: `${params.recipientName} updated their wish list. Tap to view their gift ideas.`,
          url: `/p/${giver.inviteToken}`,
        });

        if (res.ok) {
          pushSent += 1;
        } else if (res.expired) {
          await db
            .delete(pushSubscriptions)
            .where(eq(pushSubscriptions.id, sub.id));
        }
      } catch {
        // Ignore transient push errors so saving the wish list always succeeds
      }
    }
  }

  if (services.emailProvider && giver.email) {
    try {
      const rendered = renderWishlistUpdateEmail({
        giverName: giver.name,
        recipientName: params.recipientName,
        drawName: params.drawName,
        giverUrl,
        locale: params.locale,
      });

      await services.emailProvider.send({
        to: giver.email,
        subject: rendered.subject,
        text: rendered.text,
        html: rendered.html,
      });
      emailSent = true;
    } catch {
      // Ignore email errors so wish list save still succeeds cleanly
    }
  }

  const notified = pushSent > 0 || emailSent;
  if (notified) {
    await db
      .update(participants)
      .set({ lastNotifiedGiverAt: now })
      .where(eq(participants.id, params.recipientId));
  }

  return {
    notified,
    pushSent,
    emailSent,
    skippedCooldown: false,
  };
}

/**
 * Sends an anonymous Web Push and/or Email alert for a new Q&A message.
 */
export async function notifyParticipantOfQaMessage(
  db: AppDatabase,
  services: NotificationServices,
  params: {
    targetParticipant: {
      id: string;
      name: string;
      email: string | null;
      inviteToken: string;
    };
    drawName: string;
    senderRole: 'santa' | 'recipient';
    recipientName: string;
    messageBody: string;
    appUrl: string;
    locale?: SupportedLocale;
  },
): Promise<{ notified: boolean; pushSent: number; emailSent: boolean }> {
  const baseUrl = params.appUrl.replace(/\/+$/, '');
  const targetUrl = `${baseUrl}/p/${params.targetParticipant.inviteToken}`;
  const isEs = params.locale === 'es';
  const fromSanta = params.senderRole === 'santa';
  let pushSent = 0;
  let emailSent = false;

  if (services.webPushSender) {
    const subs = await db
      .select()
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.participantId, params.targetParticipant.id));

    const pushTitle = fromSanta
      ? isEs
        ? `${params.drawName}: Pregunta de tu Amigo Secreto`
        : `${params.drawName}: Question from your Secret Santa`
      : isEs
        ? `${params.drawName}: ${params.recipientName} respondió`
        : `${params.drawName}: ${params.recipientName} replied`;

    for (const sub of subs) {
      try {
        const res = await services.webPushSender.send(sub, {
          title: pushTitle,
          body: params.messageBody.slice(0, 140),
          url: `/p/${params.targetParticipant.inviteToken}`,
        });

        if (res.ok) {
          pushSent += 1;
        } else if (res.expired) {
          await db
            .delete(pushSubscriptions)
            .where(eq(pushSubscriptions.id, sub.id));
        }
      } catch {
        // Ignore transient push errors
      }
    }
  }

  if (services.emailProvider && params.targetParticipant.email) {
    try {
      const rendered = renderQaNotificationEmail({
        targetName: params.targetParticipant.name,
        drawName: params.drawName,
        targetUrl,
        senderRole: params.senderRole,
        recipientName: params.recipientName,
        messageBody: params.messageBody,
        locale: params.locale,
      });

      await services.emailProvider.send({
        to: params.targetParticipant.email,
        subject: rendered.subject,
        text: rendered.text,
        html: rendered.html,
      });
      emailSent = true;
    } catch {
      // Ignore email errors so message creation still succeeds
    }
  }

  return {
    notified: pushSent > 0 || emailSent,
    pushSent,
    emailSent,
  };
}
