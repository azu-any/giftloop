import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  draws,
  participants,
  pushSubscriptions,
  wishlistItems,
} from './schema.js';
import {
  createSqliteDb,
  runSqliteMigrations,
  type SqliteConnection,
} from './sqlite.js';

describe('SQLite schema & Drizzle migrations', () => {
  let conn: SqliteConnection;

  beforeEach(async () => {
    conn = await createSqliteDb(':memory:');
    await runSqliteMigrations(conn);
  });

  afterEach(() => {
    conn.close();
  });

  it('applies migrations, enforces unique indexes, and cascades on draw deletion', async () => {
    const now = Date.now();

    await conn.db.insert(draws).values({
      id: 'draw-1',
      name: 'Family Gift Exchange',
      adminTokenHash: 'hash-1',
      status: 'draft',
      expiresAt: now + 90 * 86400_000,
      createdAt: now,
    });

    await conn.db.insert(participants).values([
      {
        id: 'p-1',
        drawId: 'draw-1',
        name: 'Alice',
        inviteToken: 'tok-1',
        createdAt: now,
      },
      {
        id: 'p-2',
        drawId: 'draw-1',
        name: 'Bob',
        inviteToken: 'tok-2',
        assignedToId: 'p-1',
        createdAt: now,
      },
    ]);

    await conn.db.insert(wishlistItems).values({
      id: 'w-1',
      participantId: 'p-1',
      title: 'Warm Socks',
      url: 'https://example.com/socks',
      createdAt: now,
      updatedAt: now,
    });

    await conn.db.insert(pushSubscriptions).values({
      id: 'sub-1',
      participantId: 'p-2',
      endpoint: 'https://push.example/sub/1',
      p256dh: 'key-1',
      auth: 'auth-1',
      createdAt: now,
    });

    // Unique constraint on (participant_id, endpoint)
    await expect(
      conn.db.insert(pushSubscriptions).values({
        id: 'sub-2',
        participantId: 'p-2',
        endpoint: 'https://push.example/sub/1',
        p256dh: 'key-2',
        auth: 'auth-2',
        createdAt: now,
      }),
    ).rejects.toThrow();

    // Deleting the draw cascades to participants, wishlist_items, and push_subscriptions
    await conn.db.delete(draws).where(eq(draws.id, 'draw-1'));

    expect(await conn.db.select().from(participants)).toHaveLength(0);
    expect(await conn.db.select().from(wishlistItems)).toHaveLength(0);
    expect(await conn.db.select().from(pushSubscriptions)).toHaveLength(0);
  });
});
