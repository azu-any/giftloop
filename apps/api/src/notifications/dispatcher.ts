import {
  buildParticipantInviteMessage,
  NOTIFICATION_COOLDOWN_MS,
} from '@onlinedraw/shared';
import { and, eq } from 'drizzle-orm';
import type { AppDatabase } from '../db/client.js';
import { participants, pushSubscriptions } from '../db/schema.js';
import type {
  EmailProvider,
  WebPushSender,
  WishlistNotifyResult,
} from './types.js';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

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
  },
): Promise<void> {
  const text = buildParticipantInviteMessage({
    participantName: params.participantName,
    drawName: params.drawName,
    magicUrl: params.magicUrl,
  });

  const safeName = escapeHtml(params.participantName);
  const safeDraw = escapeHtml(params.drawName);
  const safeUrl = escapeHtml(params.magicUrl);

  const html = `
    <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px;">
      <h2 style="margin-bottom: 12px;">You're invited to ${safeDraw}!</h2>
      <p>Hi ${safeName},</p>
      <p>Your Secret Santa match is ready. Open your private link to reveal who you drew and share your wish list:</p>
      <p style="margin: 24px 0;">
        <a href="${safeUrl}" style="background: #16a34a; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 600;">
          Reveal My Match
        </a>
      </p>
      <p style="font-size: 13px; color: #64748b;">Keep this link private—it belongs only to you.</p>
    </div>
  `.trim();

  await emailProvider.send({
    to: params.to,
    subject: `Your match for "${params.drawName}" is ready!`,
    text,
    html,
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
      const safeDraw = escapeHtml(params.drawName);
      const safeRecipient = escapeHtml(params.recipientName);
      const safeGiver = escapeHtml(giver.name);
      const safeUrl = escapeHtml(giverUrl);

      await services.emailProvider.send({
        to: giver.email,
        subject: `${params.recipientName} updated their wish list for "${params.drawName}"`,
        text: `Hi ${giver.name}! ${params.recipientName} just updated their wish list for "${params.drawName}". View their gift ideas here: ${giverUrl}`,
        html: `
          <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px;">
            <h2 style="margin-bottom: 12px;">Wish list updated for ${safeDraw}</h2>
            <p>Hi ${safeGiver},</p>
            <p><strong>${safeRecipient}</strong> just updated their wish list! Open your private link to check out their gift ideas:</p>
            <p style="margin: 24px 0;">
              <a href="${safeUrl}" style="background: #16a34a; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 600;">
                View Wish List
              </a>
            </p>
          </div>
        `.trim(),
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
