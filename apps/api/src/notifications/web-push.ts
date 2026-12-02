import { base64UrlToBytes, bytesToBase64Url } from '../domain/tokens.js';
import type {
  VapidConfig,
  WebPushPayload,
  WebPushSender,
  WebPushSendResult,
  WebPushSubscriptionRecord,
} from './types.js';

const encoder = new TextEncoder();

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((sum, arr) => sum + arr.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const arr of arrays) {
    out.set(arr, offset);
    offset += arr.length;
  }
  return out;
}

async function hmacSha256(keyBytes: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes as BufferSource,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, data as BufferSource);
  return new Uint8Array(sig);
}

async function hkdfExpandSingleBlock(
  prk: Uint8Array,
  info: Uint8Array,
  length: number,
): Promise<Uint8Array> {
  const block = await hmacSha256(prk, concatBytes(info, new Uint8Array([1])));
  return block.slice(0, length);
}

/**
 * Generates an uncompressed P-256 public key (65 bytes, base64url) and
 * raw private scalar `d` (32 bytes, base64url) compatible with standard VAPID tools.
 */
export async function generateVapidKeyPair(): Promise<{
  publicKey: string;
  privateKey: string;
}> {
  const keyPair = (await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify'],
  )) as CryptoKeyPair;

  const rawPub = new Uint8Array(
    (await crypto.subtle.exportKey('raw', keyPair.publicKey)) as ArrayBuffer,
  );
  const jwkPriv = (await crypto.subtle.exportKey(
    'jwk',
    keyPair.privateKey,
  )) as JsonWebKey;

  if (!jwkPriv.d) {
    throw new Error('Failed to export VAPID private key scalar');
  }

  return {
    publicKey: bytesToBase64Url(rawPub),
    privateKey: jwkPriv.d,
  };
}

async function importVapidSigningKey(
  publicKeyB64: string,
  privateKeyB64: string,
): Promise<CryptoKey> {
  const rawPub = base64UrlToBytes(publicKeyB64);
  if (rawPub.length !== 65 || rawPub[0] !== 0x04) {
    throw new Error('VAPID public key must be a 65-byte uncompressed P-256 point');
  }

  const x = bytesToBase64Url(rawPub.slice(1, 33));
  const y = bytesToBase64Url(rawPub.slice(33, 65));

  return crypto.subtle.importKey(
    'jwk',
    {
      kty: 'EC',
      crv: 'P-256',
      x,
      y,
      d: privateKeyB64,
    },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
}

/** Builds an RFC 8292 `Authorization: vapid t=..., k=...` header value. */
export async function buildVapidAuthHeader(
  endpoint: string,
  vapid: VapidConfig,
  nowSec: number = Math.floor(Date.now() / 1000),
): Promise<string> {
  const aud = new URL(endpoint).origin;
  const header = bytesToBase64Url(
    encoder.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })),
  );
  const claims = bytesToBase64Url(
    encoder.encode(
      JSON.stringify({
        aud,
        exp: nowSec + 12 * 3600,
        sub: vapid.subject,
      }),
    ),
  );

  const unsigned = `${header}.${claims}`;
  const signingKey = await importVapidSigningKey(vapid.publicKey, vapid.privateKey);
  const sigBuf = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    signingKey,
    encoder.encode(unsigned),
  );

  const jwt = `${unsigned}.${bytesToBase64Url(new Uint8Array(sigBuf))}`;
  return `vapid t=${jwt}, k=${vapid.publicKey}`;
}

/**
 * Encrypts a push payload per RFC 8291 (`aes128gcm`) using Web Crypto API.
 * Works identically on Cloudflare Workers and Node.js 20+.
 */
export async function encryptWebPushPayload(
  subscription: Pick<WebPushSubscriptionRecord, 'p256dh' | 'auth'>,
  plaintext: Uint8Array,
): Promise<Uint8Array> {
  const uaPublicBytes = base64UrlToBytes(subscription.p256dh);
  const authSecret = base64UrlToBytes(subscription.auth);

  if (uaPublicBytes.length !== 65 || uaPublicBytes[0] !== 0x04) {
    throw new Error('Invalid subscriber p256dh public key');
  }

  const uaPublicKey = await crypto.subtle.importKey(
    'raw',
    uaPublicBytes as BufferSource,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  );

  const asKeyPair = (await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits'],
  )) as CryptoKeyPair;

  const asPublicBytes = new Uint8Array(
    (await crypto.subtle.exportKey('raw', asKeyPair.publicKey)) as ArrayBuffer,
  );

  const sharedSecret = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'ECDH', public: uaPublicKey } as unknown as SubtleCryptoDeriveKeyAlgorithm,
      asKeyPair.privateKey,
      256,
    ),
  );

  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);

  // RFC 8291 Section 3.3
  const prkKey = await hmacSha256(authSecret, sharedSecret);
  const keyInfo = concatBytes(
    encoder.encode('WebPush: info\0'),
    uaPublicBytes,
    asPublicBytes,
  );
  const ikm = await hkdfExpandSingleBlock(prkKey, keyInfo, 32);

  // RFC 8188 Section 2.2 / 2.3
  const prk = await hmacSha256(salt, ikm);
  const cek = await hkdfExpandSingleBlock(
    prk,
    encoder.encode('Content-Encoding: aes128gcm\0'),
    16,
  );
  const nonce = await hkdfExpandSingleBlock(
    prk,
    encoder.encode('Content-Encoding: nonce\0'),
    12,
  );

  const aesKey = await crypto.subtle.importKey(
    'raw',
    cek as BufferSource,
    { name: 'AES-GCM' },
    false,
    ['encrypt'],
  );

  // Final record delimiter byte (0x02)
  const paddedPlaintext = concatBytes(plaintext, new Uint8Array([0x02]));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: nonce as BufferSource },
      aesKey,
      paddedPlaintext as BufferSource,
    ),
  );

  // RFC 8188 header: salt(16) || rs(4, BE) || idlen(1) || asPublic(65)
  const recordSize = new Uint8Array(4);
  new DataView(recordSize.buffer).setUint32(0, 4096, false);

  return concatBytes(
    salt,
    recordSize,
    new Uint8Array([asPublicBytes.length]),
    asPublicBytes,
    ciphertext,
  );
}

export function createWebPushSender(
  vapid: VapidConfig,
  fetchFn: typeof fetch = fetch,
): WebPushSender {
  return {
    publicKey: vapid.publicKey,
    async send(subscription, payload): Promise<WebPushSendResult> {
      const bodyBytes = await encryptWebPushPayload(
        subscription,
        encoder.encode(JSON.stringify(payload)),
      );
      const authHeader = await buildVapidAuthHeader(subscription.endpoint, vapid);

      const response = await fetchFn(subscription.endpoint, {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Encoding': 'aes128gcm',
          'Content-Type': 'application/octet-stream',
          TTL: '86400',
        },
        body: bodyBytes as BodyInit,
      });

      const expired = response.status === 404 || response.status === 410;
      return {
        ok: response.ok,
        status: response.status,
        expired,
      };
    },
  };
}
