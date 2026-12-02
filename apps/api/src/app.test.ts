import { EMERGENCY_REVEAL_PHRASE, RESET_DRAW_PHRASE } from '@onlinedraw/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { pushSubscriptions } from './db/schema.js';
import { ensureRuntimeSecrets } from './db/settings.js';
import {
  createSqliteDb,
  runSqliteMigrations,
  type SqliteConnection,
} from './db/sqlite.js';
import { purgeExpiredDraws } from './jobs/cleanup.js';
import type {
  EmailMessage,
  EmailProvider,
  WebPushPayload,
  WebPushSender,
  WebPushSendResult,
} from './notifications/types.js';

interface TestHarness {
  app: ReturnType<typeof createApp>;
  conn: SqliteConnection;
  sentEmails: EmailMessage[];
  sentPushes: Array<{ endpoint: string; payload: WebPushPayload }>;
  setNextPushResult: (res: WebPushSendResult) => void;
  setNow: (ms: number) => void;
}

async function createTestHarness(): Promise<TestHarness> {
  const conn = await createSqliteDb(':memory:');
  await runSqliteMigrations(conn);

  let currentNow = Date.UTC(2026, 11, 1, 12, 0, 0);
  const sentEmails: EmailMessage[] = [];
  const sentPushes: Array<{ endpoint: string; payload: WebPushPayload }> = [];
  let nextPushResult: WebPushSendResult = { ok: true, status: 201, expired: false };

  const emailProvider: EmailProvider = {
    name: 'mock-email',
    async send(msg) {
      sentEmails.push(msg);
    },
  };

  const webPushSender: WebPushSender = {
    publicKey: 'mock-vapid-public-key',
    async send(sub, payload) {
      sentPushes.push({ endpoint: sub.endpoint, payload });
      return nextPushResult;
    },
  };

  const app = createApp(() => ({
    db: conn.db,
    runtime: 'node',
    appUrl: 'https://draw.example',
    sessionSecret: 'test-session-secret-0123456789abcdef',
    emailProvider,
    webPushSender,
    now: () => currentNow,
  }));

  return {
    app,
    conn,
    sentEmails,
    sentPushes,
    setNextPushResult: (res) => {
      nextPushResult = res;
    },
    setNow: (ms) => {
      currentNow = ms;
    },
  };
}

function jsonReq(
  path: string,
  method: string,
  body?: unknown,
  headers?: Record<string, string>,
): Request {
  return new Request(`https://draw.example${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe('OnlineDraw API integration', () => {
  let harness: TestHarness;

  beforeEach(async () => {
    harness = await createTestHarness();
  });

  afterEach(() => {
    harness.conn.close();
  });

  it('sets security headers and exposes health/capabilities', async () => {
    const res = await harness.app.fetch(new Request('https://draw.example/api/health'));
    expect(res.status).toBe(200);
    expect(res.headers.get('Referrer-Policy')).toBe('no-referrer');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('X-Frame-Options')).toBe('DENY');
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
    expect(res.headers.get('Cache-Control')).toBe('no-store');

    const body = await res.json();
    expect(body).toEqual({
      ok: true,
      runtime: 'node',
      capabilities: { email: true, webPush: true },
    });
  });

  it('runs the full Secret Santa flow: draw, secrecy, unwrap, wish list, push & email notifications, and cooldown', async () => {
    const createRes = await harness.app.fetch(
      jsonReq('/api/draws', 'POST', {
        name: 'Smith Family Christmas',
        budget: '$35',
        eventDate: '2026-12-25',
        notes: 'Wrapped gifts under the tree!',
      }),
    );
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as {
      drawId: string;
      adminToken: string;
      hasPasscode: boolean;
    };
    expect(created.hasPasscode).toBe(false);

    // Add 2 participants -> draw should fail until 3 exist
    for (const p of [
      { name: 'Alice', email: 'alice@example.com', phone: '+1 555 111 2222' },
      { name: 'Bob', email: 'bob@example.com' },
    ]) {
      const addRes = await harness.app.fetch(
        jsonReq(`/api/manage/${created.adminToken}/participants`, 'POST', p),
      );
      expect(addRes.status).toBe(201);
    }

    const tooFewRes = await harness.app.fetch(
      jsonReq(`/api/manage/${created.adminToken}/draw`, 'POST'),
    );
    expect(tooFewRes.status).toBe(400);

    // Add 3rd participant and run the draw
    const addThirdRes = await harness.app.fetch(
      jsonReq(`/api/manage/${created.adminToken}/participants`, 'POST', {
        name: 'Carol',
        phone: '+1 555 333 4444',
      }),
    );
    expect(addThirdRes.status).toBe(201);

    const drawRes = await harness.app.fetch(
      jsonReq(`/api/manage/${created.adminToken}/draw`, 'POST'),
    );
    expect(drawRes.status).toBe(200);

    // Roster is now locked
    const lockedAddRes = await harness.app.fetch(
      jsonReq(`/api/manage/${created.adminToken}/participants`, 'POST', {
        name: 'Latecomer',
      }),
    );
    expect(lockedAddRes.status).toBe(409);

    // Admin view must NEVER expose assignedToId or recipient names
    const manageRes = await harness.app.fetch(
      new Request(`https://draw.example/api/manage/${created.adminToken}`),
    );
    expect(manageRes.status).toBe(200);
    const manageData = (await manageRes.json()) as {
      locked: false;
      participants: Array<{
        id: string;
        name: string;
        inviteToken: string;
        email: string | null;
        viewedAt: number | null;
      }>;
    };
    expect(manageData.locked).toBe(false);
    expect(manageData.participants).toHaveLength(3);
    for (const p of manageData.participants) {
      expect('assignedToId' in p).toBe(false);
    }

    // Optional bulk email sends to Alice & Bob and skips Carol (no email)
    const emailRes = await harness.app.fetch(
      jsonReq(`/api/manage/${created.adminToken}/send-emails`, 'POST'),
    );
    expect(emailRes.status).toBe(200);
    expect(await emailRes.json()).toEqual({ sent: 2, skipped: 1, failed: 0 });
    expect(harness.sentEmails).toHaveLength(2);
    harness.sentEmails.length = 0;

    // Every participant's match is hidden before POST /reveal, and valid after
    const giverToRecipientName = new Map<string, string>();
    for (const p of manageData.participants) {
      const beforeRes = await harness.app.fetch(
        new Request(`https://draw.example/api/p/${p.inviteToken}`),
      );
      expect(beforeRes.status).toBe(200);
      const before = (await beforeRes.json()) as {
        hasMatch: boolean;
        match: unknown;
      };
      expect(before.hasMatch).toBe(true);
      expect(before.match).toBeNull();

      const revealRes = await harness.app.fetch(
        jsonReq(`/api/p/${p.inviteToken}/reveal`, 'POST'),
      );
      expect(revealRes.status).toBe(200);
      const revealed = (await revealRes.json()) as {
        viewedAt: number;
        match: { name: string };
      };
      expect(revealed.match.name).not.toBe(p.name);
      giverToRecipientName.set(p.name, revealed.match.name);
    }

    // Pick Alice as giver, subscribe her to Web Push, and let her recipient save a wish list
    const alice = manageData.participants.find((p) => p.name === 'Alice')!;
    const alicesRecipientName = giverToRecipientName.get('Alice')!;
    const alicesRecipient = manageData.participants.find(
      (p) => p.name === alicesRecipientName,
    )!;

    const subRes = await harness.app.fetch(
      jsonReq(`/api/p/${alice.inviteToken}/push-subscribe`, 'POST', {
        endpoint: 'https://push.example/alice',
        keys: { p256dh: 'mock-p256dh', auth: 'mock-auth' },
      }),
    );
    expect(subRes.status).toBe(201);

    const saveWishlistRes = await harness.app.fetch(
      jsonReq(`/api/p/${alicesRecipient.inviteToken}/wishlist`, 'PUT', {
        items: [
          {
            title: 'Pour-over Coffee Kettle',
            url: 'https://shop.example/kettle',
            priceHint: '$30',
            notes: 'Matte black',
          },
        ],
        notifySanta: true,
      }),
    );
    expect(saveWishlistRes.status).toBe(200);
    const savedWishlist = (await saveWishlistRes.json()) as {
      wishlistItems: Array<{ title: string }>;
      notification: {
        notified: boolean;
        pushSent: number;
        emailSent: boolean;
        skippedCooldown: boolean;
      };
    };
    expect(savedWishlist.wishlistItems).toHaveLength(1);
    expect(savedWishlist.notification).toEqual({
      notified: true,
      pushSent: 1,
      emailSent: true,
      skippedCooldown: false,
    });
    expect(harness.sentPushes).toHaveLength(1);
    expect(harness.sentPushes[0]!.endpoint).toBe('https://push.example/alice');
    expect(harness.sentEmails).toHaveLength(1);
    expect(harness.sentEmails[0]!.to).toBe('alice@example.com');

    // Second save within 5-minute cooldown should not spam Alice
    const quickSaveRes = await harness.app.fetch(
      jsonReq(`/api/p/${alicesRecipient.inviteToken}/wishlist`, 'PUT', {
        items: [{ title: 'Kettle + Filters' }],
        notifySanta: true,
      }),
    );
    const quickSaved = (await quickSaveRes.json()) as {
      notification: { skippedCooldown: boolean };
    };
    expect(quickSaved.notification.skippedCooldown).toBe(true);
    expect(harness.sentPushes).toHaveLength(1);

    // After cooldown expires, a 410 push response prunes Alice's dead subscription
    harness.setNow(Date.UTC(2026, 11, 1, 12, 10, 0));
    harness.setNextPushResult({ ok: false, status: 410, expired: true });
    await harness.app.fetch(
      jsonReq(`/api/p/${alicesRecipient.inviteToken}/wishlist`, 'PUT', {
        items: [{ title: 'Updated Gift' }],
        notifySanta: true,
      }),
    );
    const remainingSubs = await harness.conn.db.select().from(pushSubscriptions);
    expect(remainingSubs).toHaveLength(0);
  });

  it('enforces optional per-draw organizer passcode via signed HttpOnly cookie', async () => {
    const createRes = await harness.app.fetch(
      jsonReq('/api/draws', 'POST', {
        name: 'Locked Draw',
        passcode: 'my-secret-pin',
      }),
    );
    expect(createRes.status).toBe(201);
    const setCookieHeader = createRes.headers.get('set-cookie');
    expect(setCookieHeader).toContain('HttpOnly');
    expect(setCookieHeader).toContain('SameSite=Strict');

    const { adminToken } = (await createRes.json()) as { adminToken: string };

    // Request WITHOUT cookie sees locked state and cannot mutate
    const lockedGet = await harness.app.fetch(
      new Request(`https://draw.example/api/manage/${adminToken}`),
    );
    expect(lockedGet.status).toBe(200);
    expect(await lockedGet.json()).toMatchObject({ locked: true });

    const lockedPost = await harness.app.fetch(
      jsonReq(`/api/manage/${adminToken}/participants`, 'POST', { name: 'Intruder' }),
    );
    expect(lockedPost.status).toBe(401);

    // Wrong passcode rejected
    const badUnlock = await harness.app.fetch(
      jsonReq(`/api/manage/${adminToken}/unlock`, 'POST', { passcode: 'wrong' }),
    );
    expect(badUnlock.status).toBe(401);

    // Correct passcode returns unlock cookie
    const goodUnlock = await harness.app.fetch(
      jsonReq(`/api/manage/${adminToken}/unlock`, 'POST', {
        passcode: 'my-secret-pin',
      }),
    );
    expect(goodUnlock.status).toBe(200);
    const cookiePair = goodUnlock.headers.get('set-cookie')!.split(';')[0]!;

    const unlockedGet = await harness.app.fetch(
      new Request(`https://draw.example/api/manage/${adminToken}`, {
        headers: { Cookie: cookiePair },
      }),
    );
    expect(unlockedGet.status).toBe(200);
    expect(await unlockedGet.json()).toMatchObject({ locked: false });
  });

  it('supports high-friction emergency reveal with audit timestamp and reset with token rotation', async () => {
    const createRes = await harness.app.fetch(
      jsonReq('/api/draws', 'POST', { name: 'Audit Draw' }),
    );
    const { adminToken } = (await createRes.json()) as { adminToken: string };

    const oldTokens: string[] = [];
    for (const name of ['A', 'B', 'C']) {
      const r = await harness.app.fetch(
        jsonReq(`/api/manage/${adminToken}/participants`, 'POST', { name }),
      );
      const { participant } = (await r.json()) as {
        participant: { inviteToken: string };
      };
      oldTokens.push(participant.inviteToken);
    }

    await harness.app.fetch(jsonReq(`/api/manage/${adminToken}/draw`, 'POST'));

    // Wrong confirmation phrase fails
    const badReveal = await harness.app.fetch(
      jsonReq(`/api/manage/${adminToken}/emergency-reveal`, 'POST', {
        confirmationPhrase: 'please show me',
      }),
    );
    expect(badReveal.status).toBe(400);

    // Exact phrase reveals matches and records audit timestamp
    const revealRes = await harness.app.fetch(
      jsonReq(`/api/manage/${adminToken}/emergency-reveal`, 'POST', {
        confirmationPhrase: EMERGENCY_REVEAL_PHRASE,
      }),
    );
    expect(revealRes.status).toBe(200);
    const revealBody = (await revealRes.json()) as {
      emergencyRevealedAt: number;
      matches: Array<{ giverName: string; recipientName: string }>;
    };
    expect(revealBody.emergencyRevealedAt).toBeGreaterThan(0);
    expect(revealBody.matches).toHaveLength(3);

    // Reset & Re-draw rotates all invite tokens and returns to draft
    const resetRes = await harness.app.fetch(
      jsonReq(`/api/manage/${adminToken}/reset`, 'POST', {
        confirmationPhrase: RESET_DRAW_PHRASE,
      }),
    );
    expect(resetRes.status).toBe(200);
    const resetBody = (await resetRes.json()) as {
      status: string;
      participants: Array<{ inviteToken: string }>;
    };
    expect(resetBody.status).toBe('draft');
    for (let i = 0; i < oldTokens.length; i++) {
      expect(resetBody.participants[i]!.inviteToken).not.toBe(oldTokens[i]);
      const oldLinkRes = await harness.app.fetch(
        new Request(`https://draw.example/api/p/${oldTokens[i]}`),
      );
      expect(oldLinkRes.status).toBe(404);
    }
  });

  it('enforces 90-day draw expiration (410 Gone) and purges expired draws', async () => {
    const createRes = await harness.app.fetch(
      jsonReq('/api/draws', 'POST', {
        name: 'Ephemeral Draw',
        eventDate: '2026-12-25',
      }),
    );
    const { adminToken, expiresAt } = (await createRes.json()) as {
      adminToken: string;
      expiresAt: number;
    };

    harness.setNow(expiresAt + 1000);

    const expiredRes = await harness.app.fetch(
      new Request(`https://draw.example/api/manage/${adminToken}`),
    );
    expect(expiredRes.status).toBe(410);

    const purged = await purgeExpiredDraws(harness.conn.db, expiresAt + 1000);
    expect(purged).toBe(1);

    const goneRes = await harness.app.fetch(
      new Request(`https://draw.example/api/manage/${adminToken}`),
    );
    expect(goneRes.status).toBe(404);
  });

  it('auto-generates and persists runtime secrets in app_settings for zero-config Docker boots', async () => {
    const first = await ensureRuntimeSecrets(harness.conn.db, {});
    const second = await ensureRuntimeSecrets(harness.conn.db, {});

    expect(first.sessionSecret).toBe(second.sessionSecret);
    expect(first.vapid.publicKey).toBe(second.vapid.publicKey);
    expect(first.vapid.privateKey).toBe(second.vapid.privateKey);
  });
});
