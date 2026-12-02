import { describe, expect, it } from 'vitest';
import { base64UrlToBytes, bytesToBase64Url } from '../domain/tokens.js';
import {
  buildVapidAuthHeader,
  createWebPushSender,
  encryptWebPushPayload,
  generateVapidKeyPair,
} from './web-push.js';

describe('WebCrypto VAPID Web Push', () => {
  it('generates valid P-256 VAPID keys and signs verifiable ES256 JWTs', async () => {
    const keys = await generateVapidKeyPair();
    const rawPub = base64UrlToBytes(keys.publicKey);
    expect(rawPub.length).toBe(65);
    expect(rawPub[0]).toBe(0x04);

    const authHeader = await buildVapidAuthHeader(
      'https://fcm.googleapis.com/fcm/send/test-sub',
      {
        publicKey: keys.publicKey,
        privateKey: keys.privateKey,
        subject: 'mailto:test@example.com',
      },
      1_700_000_000,
    );

    expect(authHeader.startsWith('vapid t=')).toBe(true);
    const match = authHeader.match(/^vapid t=([^,]+), k=(.+)$/);
    expect(match).not.toBeNull();

    const jwt = match![1]!;
    const [headerB64, claimsB64, sigB64] = jwt.split('.');
    expect(headerB64).toBeDefined();
    expect(claimsB64).toBeDefined();
    expect(sigB64).toBeDefined();

    const claims = JSON.parse(
      new TextDecoder().decode(base64UrlToBytes(claimsB64!)),
    ) as { aud: string; exp: number; sub: string };
    expect(claims.aud).toBe('https://fcm.googleapis.com');
    expect(claims.sub).toBe('mailto:test@example.com');
    expect(claims.exp).toBe(1_700_000_000 + 12 * 3600);

    // Cryptographically verify the ES256 signature with the public key
    const verifyKey = await crypto.subtle.importKey(
      'raw',
      rawPub as BufferSource,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    );
    const valid = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      verifyKey,
      base64UrlToBytes(sigB64!) as BufferSource,
      new TextEncoder().encode(`${headerB64}.${claimsB64}`),
    );
    expect(valid).toBe(true);
  });

  it('encrypts aes128gcm payloads and handles 201/410 push responses', async () => {
    const vapidKeys = await generateVapidKeyPair();

    // Generate a realistic browser ECDH P-256 subscriber keypair + 16-byte auth
    const uaKeyPair = (await crypto.subtle.generateKey(
      { name: 'ECDH', namedCurve: 'P-256' },
      true,
      ['deriveBits'],
    )) as CryptoKeyPair;
    const uaPubRaw = new Uint8Array(
      (await crypto.subtle.exportKey('raw', uaKeyPair.publicKey)) as ArrayBuffer,
    );
    const authBytes = new Uint8Array(16);
    crypto.getRandomValues(authBytes);

    const subscription = {
      endpoint: 'https://push.example/send/abc',
      p256dh: bytesToBase64Url(uaPubRaw),
      auth: bytesToBase64Url(authBytes),
    };

    const plaintext = new TextEncoder().encode(
      JSON.stringify({ title: 'Hello', body: 'World', url: '/p/123' }),
    );
    const body = await encryptWebPushPayload(subscription, plaintext);

    // RFC 8188 header: 16 salt + 4 rs + 1 idlen + 65 pubkey = 86 bytes + ciphertext (> plaintext + 16 tag)
    expect(body.length).toBeGreaterThan(86 + plaintext.length + 16);
    expect(body[20]).toBe(65);
    expect(body[21]).toBe(0x04);

    let capturedHeaders: Headers | undefined;
    const senderOk = createWebPushSender(
      { ...vapidKeys, subject: 'mailto:test@example.com' },
      async (_url, init) => {
        capturedHeaders = new Headers(init?.headers);
        return new Response(null, { status: 201 });
      },
    );

    const resOk = await senderOk.send(subscription, {
      title: 'Test',
      body: 'Updated',
      url: '/p/123',
    });
    expect(resOk).toEqual({ ok: true, status: 201, expired: false });
    expect(capturedHeaders?.get('Content-Encoding')).toBe('aes128gcm');
    expect(capturedHeaders?.get('Authorization')).toContain('vapid t=');

    const senderGone = createWebPushSender(
      { ...vapidKeys, subject: 'mailto:test@example.com' },
      async () => new Response(null, { status: 410 }),
    );
    const resGone = await senderGone.send(subscription, {
      title: 'Test',
      body: 'Updated',
      url: '/p/123',
    });
    expect(resGone).toEqual({ ok: false, status: 410, expired: true });
  });
});
