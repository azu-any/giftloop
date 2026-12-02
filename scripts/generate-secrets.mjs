#!/usr/bin/env node
/**
 * Generates fresh SESSION_SECRET and P-256 VAPID keys using Web Crypto API.
 * Useful when configuring secrets for Cloudflare Workers (`wrangler secret put`)
 * or pinning keys in Docker `.env`.
 */

function toBase64Url(bytes) {
  return Buffer.from(bytes)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

async function main() {
  const sessionBytes = new Uint8Array(32);
  crypto.getRandomValues(sessionBytes);
  const sessionSecret = toBase64Url(sessionBytes);

  const keyPair = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify'],
  );

  const rawPub = new Uint8Array(
    await crypto.subtle.exportKey('raw', keyPair.publicKey),
  );
  const jwkPriv = await crypto.subtle.exportKey('jwk', keyPair.privateKey);

  console.log('# Generated GiftLoop secrets (keep private!)');
  console.log(`SESSION_SECRET=${sessionSecret}`);
  console.log(`VAPID_PUBLIC_KEY=${toBase64Url(rawPub)}`);
  console.log(`VAPID_PRIVATE_KEY=${jwkPriv.d}`);
  console.log('VAPID_SUBJECT=mailto:admin@example.com');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
