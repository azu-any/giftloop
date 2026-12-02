import { describe, expect, it } from 'vitest';
import {
  computeExpiresAt,
  generateAdminToken,
  generateInviteToken,
  generateSecretKey,
  hashPasscode,
  sha256Hex,
  signAdminUnlockCookie,
  verifyAdminUnlockCookie,
  verifyPasscode,
} from './tokens.js';

describe('domain/tokens crypto utilities', () => {
  it('generates URL-safe high-entropy admin and invite tokens', () => {
    const admin1 = generateAdminToken();
    const admin2 = generateAdminToken();
    expect(admin1).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(admin1).not.toBe(admin2);

    const invite1 = generateInviteToken();
    const invite2 = generateInviteToken();
    expect(invite1).toMatch(/^[A-Za-z0-9_-]{24}$/);
    expect(invite1).not.toBe(invite2);
  });

  it('computes deterministic SHA-256 hex digests', async () => {
    const hash = await sha256Hex('hello');
    expect(hash).toBe(
      '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824',
    );
  });

  it('hashes and verifies optional organizer passcodes with PBKDF2-SHA256', async () => {
    const stored = await hashPasscode('santa-2026');
    expect(stored.startsWith('pbkdf2_sha256$100000$')).toBe(true);

    expect(await verifyPasscode('santa-2026', stored)).toBe(true);
    expect(await verifyPasscode('wrong-pass', stored)).toBe(false);
    expect(await verifyPasscode('santa-2026', 'invalid-format')).toBe(false);
  });

  it('signs and verifies draw-scoped HMAC unlock cookies', async () => {
    const secret = generateSecretKey();
    const now = Date.UTC(2026, 11, 1);
    const cookie = await signAdminUnlockCookie('draw-123', secret, 60_000, now);

    expect(
      await verifyAdminUnlockCookie(cookie, 'draw-123', secret, now + 10_000),
    ).toBe(true);
    expect(
      await verifyAdminUnlockCookie(cookie, 'other-draw', secret, now + 10_000),
    ).toBe(false);
    expect(
      await verifyAdminUnlockCookie(cookie, 'draw-123', 'wrong-secret', now + 10_000),
    ).toBe(false);
    expect(
      await verifyAdminUnlockCookie(cookie, 'draw-123', secret, now + 60_001),
    ).toBe(false);
    expect(
      await verifyAdminUnlockCookie(`${cookie}x`, 'draw-123', secret, now + 10_000),
    ).toBe(false);
  });

  it('computes 90-day expiration from eventDate or createdAt fallback', () => {
    const createdAt = Date.UTC(2026, 10, 1, 12, 0, 0);
    const dayMs = 24 * 60 * 60 * 1000;

    expect(computeExpiresAt(null, createdAt)).toBe(createdAt + 90 * dayMs);

    const fromEvent = computeExpiresAt('2026-12-25', createdAt);
    const expectedEventEnd = Date.UTC(2026, 11, 25, 23, 59, 59, 999);
    expect(fromEvent).toBe(expectedEventEnd + 90 * dayMs);
  });
});
