import { DRAW_EXPIRY_DAYS } from '@onlinedraw/shared';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

const PBKDF2_ITERATIONS = 100_000;
const PBKDF2_SALT_BYTES = 16;
const PBKDF2_HASH_BYTES = 32;
const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_UNLOCK_TTL_MS = 7 * DAY_MS;

export function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function base64UrlToBytes(input: string): Uint8Array {
  const padded = input
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(input.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i]! ^ b[i]!;
  }
  return diff === 0;
}

export function randomToken(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

export function generateId(): string {
  return crypto.randomUUID();
}

/** 256-bit random capability token for /manage/:adminToken. */
export function generateAdminToken(): string {
  return randomToken(32);
}

/** 144-bit random capability token for /p/:inviteToken. */
export function generateInviteToken(): string {
  return randomToken(18);
}

/** 256-bit random secret for HMAC cookie signing. */
export function generateSecretKey(): string {
  return randomToken(32);
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  const bytes = new Uint8Array(digest);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function derivePbkdf2Bits(
  passcode: string,
  salt: Uint8Array,
  iterations: number,
): Promise<Uint8Array> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passcode),
    'PBKDF2',
    false,
    ['deriveBits'],
  );

  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    PBKDF2_HASH_BYTES * 8,
  );

  return new Uint8Array(derived);
}

/**
 * Hashes an optional organizer passcode using WebCrypto PBKDF2-SHA256.
 * Format: pbkdf2_sha256$<iterations>$<salt_b64url>$<hash_b64url>
 */
export async function hashPasscode(passcode: string): Promise<string> {
  const salt = new Uint8Array(PBKDF2_SALT_BYTES);
  crypto.getRandomValues(salt);
  const derived = await derivePbkdf2Bits(passcode, salt, PBKDF2_ITERATIONS);
  return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${bytesToBase64Url(salt)}$${bytesToBase64Url(derived)}`;
}

export async function verifyPasscode(
  passcode: string,
  storedHash: string,
): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') {
    return false;
  }

  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 10_000 || iterations > 1_000_000) {
    return false;
  }

  try {
    const salt = base64UrlToBytes(parts[2]!);
    const expected = base64UrlToBytes(parts[3]!);
    const actual = await derivePbkdf2Bits(passcode, salt, iterations);
    return constantTimeEqual(actual, expected);
  } catch {
    return false;
  }
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
}

interface UnlockCookiePayload {
  drawId: string;
  exp: number;
}

export async function signAdminUnlockCookie(
  drawId: string,
  secret: string,
  ttlMs: number = DEFAULT_UNLOCK_TTL_MS,
  now: number = Date.now(),
): Promise<string> {
  const payload: UnlockCookiePayload = {
    drawId,
    exp: now + ttlMs,
  };
  const payloadEncoded = bytesToBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey(secret);
  const sigBuffer = await crypto.subtle.sign(
    'HMAC',
    key,
    encoder.encode(payloadEncoded),
  );
  const sigEncoded = bytesToBase64Url(new Uint8Array(sigBuffer));
  return `${payloadEncoded}.${sigEncoded}`;
}

export async function verifyAdminUnlockCookie(
  cookieValue: string,
  expectedDrawId: string,
  secret: string,
  now: number = Date.now(),
): Promise<boolean> {
  const parts = cookieValue.split('.');
  if (parts.length !== 2) return false;

  const [payloadEncoded, sigEncoded] = parts;
  if (!payloadEncoded || !sigEncoded) return false;

  try {
    const key = await importHmacKey(secret);
    const expectedSigBuffer = await crypto.subtle.sign(
      'HMAC',
      key,
      encoder.encode(payloadEncoded),
    );
    const expectedSig = new Uint8Array(expectedSigBuffer);
    const actualSig = base64UrlToBytes(sigEncoded);

    if (!constantTimeEqual(actualSig, expectedSig)) {
      return false;
    }

    const parsed = JSON.parse(
      decoder.decode(base64UrlToBytes(payloadEncoded)),
    ) as Partial<UnlockCookiePayload>;

    return (
      parsed.drawId === expectedDrawId &&
      typeof parsed.exp === 'number' &&
      parsed.exp > now
    );
  } catch {
    return false;
  }
}

/**
 * Computes draw expiration: 90 days after eventDate (23:59:59.999 UTC),
 * or 90 days after createdAt if no eventDate is set.
 */
export function computeExpiresAt(
  eventDate: string | null | undefined,
  createdAt: number,
): number {
  if (eventDate) {
    const [yearStr, monthStr, dayStr] = eventDate.split('-');
    const eventEndUtc = Date.UTC(
      Number(yearStr),
      Number(monthStr) - 1,
      Number(dayStr),
      23,
      59,
      59,
      999,
    );
    if (!Number.isNaN(eventEndUtc)) {
      return eventEndUtc + DRAW_EXPIRY_DAYS * DAY_MS;
    }
  }
  return createdAt + DRAW_EXPIRY_DAYS * DAY_MS;
}
