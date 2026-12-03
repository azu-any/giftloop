# GiftLoop

A free, zero-account, self-hostable Secret Santa & gift exchange web app for friends, families, and teams.  
Designed around **WhatsApp-first sharing**, **blind organizer privacy**, **interactive scratch-off reveals**, **anonymous wish list push alerts**, and **bilingual English/Spanish (`EN / ES`) support**.

**Live Demo:** https://giftloop.azuanymila.me

Built with end-to-end TypeScript so the **exact same codebase** deploys to:
1. **Cloudflare Workers + D1** (24/7 free cloud hosting—no need to keep your computer on)
2. **Docker + SQLite** (`docker compose up -d` for anyone who wants to self-host independently)

---

## Key Features

- **Zero User Accounts:** Organizers manage draws via a 256-bit unguessable Admin Code/URL (hashed with SHA-256 in the database) with an optional per-draw organizer passcode (`PBKDF2-SHA256` + `HttpOnly; SameSite=Strict` HMAC cookie).
- **WhatsApp & SMS Deep Links (Free, Zero API Keys):** Each participant receives a private magic link (`/p/<token>`). Invite messages never contain the drawn name, so the organizer can send them directly in WhatsApp without ever seeing who got whom.
- **Interactive Scratch-to-Unwrap Reveal:** Participants scratch away a gold-foil canvas (or tap to unwrap) to reveal their match with a confetti burst and a quick privacy hide toggle.
- **Wish Lists & Anonymous Notifications:**
  - **Web Push (VAPID):** Zero-dependency WebCrypto RFC 8291 (`aes128gcm`) + RFC 8292 (`ES256`) push sender working identically on Cloudflare Workers and Node.js.
  - **Optional Email:** Pluggable adapter supporting **Resend** (Cloudflare Workers & Docker) or standard **SMTP** (Docker/Node).
  - Automatic 5-minute anti-spam cooldown and dead-subscription (`404`/`410`) pruning.
- **High-Friction Safety Controls & Auto-Cleanup:**
  - Roster locks after the draw; emergency reveal and reset/re-draw both require exact confirmation phrases (emergency reveal records a permanent audit banner; reset invalidates and rotates all participant links).
  - Draws expire automatically **90 days after the exchange date** (`410 Gone` + scheduled daily cleanup).
- **Bilingual UI (`EN / ES`):** Automatic browser language detection with a header `EN | ES` toggle and localized WhatsApp/SMS invite messages.
- **Security Hardening:** `Referrer-Policy: no-referrer` (prevents leaking magic tokens to external store links), `X-Robots-Tag: noindex, nofollow`, `Cache-Control: no-store`, `X-Frame-Options: DENY`, and `http(s)`-only URL validation.

---

## Tech Stack & Architecture

| Layer | Technology |
| :--- | :--- |
| **Monorepo** | TypeScript (strict) · npm workspaces (`packages/shared`, `apps/api`, `apps/web`) |
| **API Runtime** | Hono + Zod (Web-standard `Request`/`Response` running on `workerd` and Node 22) |
| **Database & ORM** | Drizzle ORM + SQLite (`Cloudflare D1` in Workers, `@libsql/client` in Docker) |
| **Frontend PWA** | React 19 + Vite 7 + Tailwind CSS v4 + React Router + Service Worker |
| **Testing** | Vitest (derangement uniformity, WebCrypto tokens/passcodes, RFC 8291 Web Push, full API lifecycle) |

```text
├── packages/shared/       # Shared Zod schemas & localized WhatsApp/SMS share-link builders
├── apps/api/              # Hono API, Drizzle schema/migrations, WebCrypto push, D1 & SQLite adapters
│   ├── src/entry.worker.ts  # Cloudflare Workers fetch + daily Cron Trigger
│   └── src/entry.node.ts    # Docker / Node server (API + static SPA + auto-migrations + sweep)
├── apps/web/              # React + Vite + Tailwind PWA (EN/ES i18n, Scratch reveal, Service Worker)
├── scripts/               # WebCrypto secret & VAPID key generator
├── wrangler.toml.example  # Cloudflare Workers + D1 + Static Assets template
├── Dockerfile             # Multi-stage production container (non-root, SQLite volume, healthcheck)
└── docker-compose.yml     # One-command self-hosting
```

---

## Local Development

**Prerequisites:** Node.js 20+ (tested on Node 22 / 26) and npm.

```bash
npm install

# Run unit + API integration tests and typechecks
npm run typecheck
npm test

# Option A: Build UI and run everything on http://localhost:3000
npm run build:web
npm run dev:api

# Option B: Hot-reload frontend on http://localhost:5173 (proxied to API on :3000)
npm run dev:api   # terminal 1
npm run dev:web   # terminal 2
```

---

## Option 1: Deploy Free to Cloudflare Workers + D1

Cloudflare runs GiftLoop 24/7 on their free tier (your computer does not need to stay on).

1. **Copy the Wrangler template, authenticate, and create your D1 database:**
   ```bash
   cp wrangler.toml.example wrangler.toml
   npx wrangler login
   npx wrangler d1 create giftloop-db
   ```
2. **Paste the returned `database_id`** into your local `wrangler.toml` (which is gitignored so your personal config stays private).
3. **Apply Drizzle SQL migrations to D1:**
   ```bash
   npm run cf:migrate:remote
   ```
4. **Generate and upload your secrets:**
   ```bash
   npm run generate-secrets
   npx wrangler secret put SESSION_SECRET
   npx wrangler secret put VAPID_PUBLIC_KEY
   npx wrangler secret put VAPID_PRIVATE_KEY
   # Optional: enable email invites & wish list email alerts via Resend
   npx wrangler secret put RESEND_API_KEY
   npx wrangler secret put EMAIL_FROM
   ```
5. **Build the frontend and deploy:**
   ```bash
   npm run cf:deploy
   ```

---

## Option 2: Self-Host with Docker

Anyone can run their own private instance without relying on an external server:

```bash
git clone https://github.com/azu-any/giftloop.git
cd giftloop
docker compose up -d --build
```

Open **http://localhost:3000**!

- SQLite database migrations run automatically on startup and persist in the `giftloop_data` Docker volume (`/data/app.db`).
- `SESSION_SECRET` and P-256 `VAPID` keys for browser push notifications are **auto-generated and persisted in SQLite** on first boot if not provided in `.env`.
- If hosting behind a reverse proxy (Caddy, Nginx, Traefik, or Cloudflare Tunnel), set `APP_URL=https://your-domain.example` in `.env` (see [`.env.example`](.env.example)) so email links point to your public URL.
- To enable optional email notifications in Docker, set either `RESEND_API_KEY` + `EMAIL_FROM` **or** `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `EMAIL_FROM`.

---

## Useful Scripts

| Command | Description |
| :--- | :--- |
| `npm run typecheck` | Strict TypeScript check across `shared`, `api`, and `web` |
| `npm test` | Runs Vitest unit, Web Push crypto, and SQLite API integration suites |
| `npm run build` | Builds production frontend (`apps/web/dist`) and Node API (`apps/api/dist/entry.node.mjs`) |
| `npm run generate-secrets` | Generates fresh `SESSION_SECRET` and P-256 VAPID keys via WebCrypto |
| `npm run db:generate` | Generates a new Drizzle SQL migration after editing `apps/api/src/db/schema.ts` |
| `npm run cf:deploy` | Builds frontend and deploys to Cloudflare Workers + D1 |

---

## License

[MIT](LICENSE)
