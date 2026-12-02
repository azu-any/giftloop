import { eq } from 'drizzle-orm';
import type { AppDatabase } from '../db/client.js';
import { appSettings } from '../db/schema.js';
import { generateSecretKey } from '../domain/tokens.js';
import type { VapidConfig } from '../notifications/types.js';
import { generateVapidKeyPair } from '../notifications/web-push.js';

async function getSetting(db: AppDatabase, key: string): Promise<string | null> {
  const [row] = await db
    .select()
    .from(appSettings)
    .where(eq(appSettings.key, key))
    .limit(1);
  return row?.value ?? null;
}

async function setSetting(
  db: AppDatabase,
  key: string,
  value: string,
): Promise<void> {
  await db
    .insert(appSettings)
    .values({ key, value })
    .onConflictDoUpdate({
      target: appSettings.key,
      set: { value },
    });
}

export interface RuntimeSecrets {
  sessionSecret: string;
  vapid: VapidConfig;
}

/**
 * Resolves SESSION_SECRET and VAPID keys from environment overrides or
 * persists newly auto-generated ones in `app_settings` for zero-config Docker boots.
 */
export async function ensureRuntimeSecrets(
  db: AppDatabase,
  env: {
    sessionSecret?: string;
    vapidPublicKey?: string;
    vapidPrivateKey?: string;
    vapidSubject?: string;
  },
): Promise<RuntimeSecrets> {
  let sessionSecret = env.sessionSecret?.trim() || '';
  if (!sessionSecret) {
    const stored = await getSetting(db, 'session_secret');
    if (stored) {
      sessionSecret = stored;
    } else {
      sessionSecret = generateSecretKey();
      await setSetting(db, 'session_secret', sessionSecret);
    }
  }

  let vapidPublicKey = env.vapidPublicKey?.trim() || '';
  let vapidPrivateKey = env.vapidPrivateKey?.trim() || '';
  const vapidSubject = env.vapidSubject?.trim() || 'mailto:admin@onlinedraw.local';

  if (!vapidPublicKey || !vapidPrivateKey) {
    const storedPub = await getSetting(db, 'vapid_public_key');
    const storedPriv = await getSetting(db, 'vapid_private_key');
    if (storedPub && storedPriv) {
      vapidPublicKey = storedPub;
      vapidPrivateKey = storedPriv;
    } else {
      const generated = await generateVapidKeyPair();
      vapidPublicKey = generated.publicKey;
      vapidPrivateKey = generated.privateKey;
      await setSetting(db, 'vapid_public_key', vapidPublicKey);
      await setSetting(db, 'vapid_private_key', vapidPrivateKey);
    }
  }

  return {
    sessionSecret,
    vapid: {
      publicKey: vapidPublicKey,
      privateKey: vapidPrivateKey,
      subject: vapidSubject,
    },
  };
}
