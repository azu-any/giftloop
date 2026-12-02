import { lt } from 'drizzle-orm';
import type { AppDatabase } from '../db/client.js';
import { draws } from '../db/schema.js';

/**
 * Deletes draws whose 90-day expiration timestamp has passed.
 * Foreign-key cascades remove participants, wish lists, and push subscriptions.
 */
export async function purgeExpiredDraws(
  db: AppDatabase,
  now: number = Date.now(),
): Promise<number> {
  const deleted = await db
    .delete(draws)
    .where(lt(draws.expiresAt, now))
    .returning({ id: draws.id });

  return deleted.length;
}
