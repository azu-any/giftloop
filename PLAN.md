# OnlineDraw — Project Plan & Technical Specification

A free, zero-account, self-hostable Secret Santa / gift exchange web application inspired by `drawnames.com`.  
Built with end-to-end TypeScript to run **both** on **Cloudflare Workers + D1** (24/7 free cloud hosting) and inside a **standalone Docker container + SQLite** (for anyone to self-host independently).

---

## 1. Core Goals & Constraints

- **Zero User Accounts:** No registration, passwords, or OAuth. Access relies on cryptographically random **Capability URLs** (`/manage/<adminToken>` and `/p/<inviteToken>`).
- **100% Free Messaging (WhatsApp-First):**
  - **Initial Draw Delivery:** One-click **WhatsApp (`wa.me`)** and **SMS (`sms:`)** deep links carrying each participant's private magic URL—never exposing the drawn name to the organizer—plus optional Email.
  - **Wishlist Update Alerts:** **Browser Web Push (VAPID)** when the giver opts in on their match page, plus **optional Email** (**Resend** free tier on Cloudflare / **SMTP** in Docker) when an email address is provided.
- **Privacy & Trust:** Matches are hidden from the organizer by default. An emergency override requires high-friction confirmation and leaves a visible audit timestamp.
- **Dual-Target Portability:** One TypeScript codebase deployed to **Cloudflare Workers** (`wrangler deploy`) and packaged as a **Docker image** (`docker compose up`).

---

## 2. Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Language** | TypeScript (strict) | Shared types across DB, API, domain logic, and UI |
| **Backend API** | Hono + Zod + Hono RPC | Web-standard `Request`/`Response` framework running identically on `workerd` and Node.js |
| **ORM & Database** | Drizzle ORM + SQLite | Single schema; binds to **Cloudflare D1** in Workers and **`@libsql/client`** (`file:/data/app.db`) in Docker |
| **Frontend** | React + Vite + Tailwind CSS + shadcn/ui | Mobile-first PWA UI with Service Worker for Web Push |
| **Web Push** | Web Crypto API (RFC 8291/8292) | Zero-Node-polyfill VAPID + AES-128-GCM push encryption working in both Workers and Node 20+ |
| **Email (Optional)** | Resend (`fetch`) / Nodemailer (Docker SMTP) | Pluggable `EmailProvider` adapter with graceful no-op fallback |
| **Testing** | Vitest | Unit tests for derangement solver, API routes, and lifecycle rules |
| **Tooling** | npm workspaces | Clean monorepo separating `web`, `api`, and `shared` with zero extra global tooling |

---

## 3. Repository Structure

```text
OnlineDraw/
├── package.json                  # pnpm workspace root & shared scripts
├── pnpm-workspace.yaml
├── wrangler.toml                 # Cloudflare Workers + D1 + Static Assets + Cron config
├── Dockerfile                    # Multi-stage production build (UI + API + SQLite)
├── docker-compose.yml            # One-command self-hosting setup
├── .env.example
├── packages/
│   └── shared/                   # Shared Zod schemas, API types, WhatsApp/SMS URL builders
│       ├── src/
│       │   ├── schemas.ts
│       │   ├── share-links.ts
│       │   └── index.ts
│       └── package.json
├── apps/
│   ├── api/                      # Hono backend + Drizzle DB + Domain + Notifications
│   │   ├── drizzle/              # Generated SQL migrations (shared by D1 & SQLite)
│   │   ├── src/
│   │   │   ├── db/
│   │   │   │   ├── schema.ts     # Drizzle SQLite schema
│   │   │   │   ├── client.ts     # Runtime DB interface
│   │   │   │   ├── d1.ts         # Cloudflare D1 adapter
│   │   │   │   └── sqlite.ts     # Docker better-sqlite3 adapter + auto-migration
│   │   │   ├── domain/
│   │   │   │   ├── derangement.ts      # Secret Santa matching algorithm
│   │   │   │   ├── derangement.test.ts
│   │   │   │   └── tokens.ts           # WebCrypto random tokens & SHA-256 hashing
│   │   │   ├── notifications/
│   │   │   │   ├── types.ts            # Notification & EmailProvider interfaces
│   │   │   │   ├── web-push.ts         # WebCrypto VAPID push sender
│   │   │   │   ├── email-resend.ts     # Fetch-based Resend adapter
│   │   │   │   ├── email-smtp.ts       # Node-only SMTP adapter (Docker)
│   │   │   │   └── dispatcher.ts       # Orchestrates Push + Email with cooldown
│   │   │   ├── routes/
│   │   │   │   ├── draws.ts            # Create draw
│   │   │   │   ├── manage.ts           # Organizer dashboard, draw, reveal, reset
│   │   │   │   ├── participant.ts      # Reveal match, wishlist CRUD, push subscribe
│   │   │   │   └── health.ts
│   │   │   ├── jobs/
│   │   │   │   └── cleanup.ts          # 90-day expired draw purge
│   │   │   ├── app.ts                  # Hono app factory (exports AppType for Hono RPC)
│   │   │   ├── entry.worker.ts         # Cloudflare Workers fetch + scheduled handlers
│   │   │   └── entry.node.ts           # Docker Node server (API + static UI + cron)
│   │   └── package.json
│   └── web/                      # React + Vite + Tailwind + shadcn/ui PWA
│       ├── public/
│       │   ├── sw.js                   # Service Worker for Web Push notifications
│       │   └── manifest.webmanifest
│       ├── src/
│       │   ├── lib/
│       │   │   ├── api.ts              # Typed Hono RPC client (hc<AppType>)
│       │   │   └── push.ts             # Browser PushManager subscription helper
│       │   ├── components/
│       │   │   ├── UnwrapCard.tsx      # Tap / scratch-card gift reveal animation
│       │   │   ├── WishlistEditor.tsx  # Add/edit/remove wish list items
│       │   │   ├── ShareActions.tsx    # WhatsApp, SMS, Copy Link, Email buttons
│       │   │   └── DangerModal.tsx     # High-friction phrase-typed confirmation modal
│       │   ├── pages/
│       │   │   ├── HomePage.tsx        # Landing + Create Draw form
│       │   │   ├── ManagePage.tsx      # Organizer dashboard (/manage/:adminToken)
│       │   │   └── ParticipantPage.tsx # Match reveal & wish lists (/p/:token)
│       │   ├── App.tsx
│       │   └── main.tsx
│       └── package.json
└── README.md                     # Cloudflare deploy & Docker self-hosting instructions
```

---

## 4. Database Schema (Drizzle ORM / SQLite)

All timestamps stored as ISO-8601 strings or Unix epoch integers (`integer` mode in Drizzle). Using integer Unix milliseconds (`number`) keeps queries simple and portable across D1 and `better-sqlite3`.

### Tables

1. **`draws`**
   - `id`: `text` PK (UUID / nanoid)
   - `name`: `text` NOT NULL (e.g., `"Family Christmas 2026"`)
   - `budget`: `text` nullable (e.g., `"$30"`)
   - `eventDate`: `text` nullable (`YYYY-MM-DD`)
   - `notes`: `text` nullable (custom group message / exchange instructions)
   - `adminTokenHash`: `text` NOT NULL UNIQUE (SHA-256 hex of the organizer's secret `adminToken`)
   - `adminPasscodeHash`: `text` nullable (optional organizer passcode hashed with WebCrypto `PBKDF2-SHA256` + per-draw 16-byte random salt)
   - `status`: `text` NOT NULL (`'draft' | 'drawn'`)
   - `drawnAt`: `integer` nullable
   - `emergencyRevealedAt`: `integer` nullable (set if the organizer uses emergency reveal)
   - `expiresAt`: `integer` NOT NULL (`eventDate + 90 days`, or `createdAt + 90 days` if no `eventDate`)
   - `createdAt`: `integer` NOT NULL

2. **`participants`**
   - `id`: `text` PK
   - `drawId`: `text` NOT NULL FK → `draws.id` (`ON DELETE CASCADE`)
   - `name`: `text` NOT NULL
   - `email`: `text` nullable
   - `phone`: `text` nullable
   - `inviteToken`: `text` NOT NULL UNIQUE (22+ char URL-safe random token; stored directly so the organizer can re-open `/manage/:adminToken` on any device and generate `wa.me` / `sms:` / copy links; regenerated on Reset & Re-draw)
   - `assignedToId`: `text` nullable FK → `participants.id` (`ON DELETE SET NULL`)
   - `viewedAt`: `integer` nullable (set when participant completes the unwrap/reveal)
   - `wishlistUpdatedAt`: `integer` nullable
   - `lastNotifiedGiverAt`: `integer` nullable (used for notification cooldown)
   - `createdAt`: `integer` NOT NULL

3. **`wishlist_items`**
   - `id`: `text` PK
   - `participantId`: `text` NOT NULL FK → `participants.id` (`ON DELETE CASCADE`)
   - `title`: `text` NOT NULL
   - `url`: `text` nullable (validated `http:` / `https:` only)
   - `priceHint`: `text` nullable
   - `notes`: `text` nullable (size, color, preferences)
   - `sortOrder`: `integer` NOT NULL DEFAULT `0`
   - `createdAt`: `integer` NOT NULL
   - `updatedAt`: `integer` NOT NULL

4. **`push_subscriptions`**
   - `id`: `text` PK
   - `participantId`: `text` NOT NULL FK → `participants.id` (`ON DELETE CASCADE`)
   - `endpoint`: `text` NOT NULL
   - `p256dh`: `text` NOT NULL
   - `auth`: `text` NOT NULL
   - `createdAt`: `integer` NOT NULL
   - Unique index on `(participantId, endpoint)`

5. **`app_settings`** *(Docker convenience table)*
   - `key`: `text` PK (e.g., `'vapid_public_key'`, `'vapid_private_key'`)
   - `value`: `text` NOT NULL
   - Allows Docker instances to auto-generate and persist VAPID keys on first boot if the user didn't configure env vars.

---

## 5. Security, Privacy & Lifecycle Rules

### Capability Tokens & Optional Organizer Passcode
- **`adminToken`:** 32 random bytes (`crypto.getRandomValues`), base64url-encoded (~43 chars). Only its **SHA-256 hash** is stored in `draws.adminTokenHash`. Returned once upon draw creation and included in the `/manage/:adminToken` URL (also enterable as a standalone Admin Code on `/`).
- **Optional Per-Draw Organizer Passcode:** When creating a draw, the organizer may optionally set a secret passcode (e.g., 4–64 chars). Stored in `draws.adminPasscodeHash` using WebCrypto `PBKDF2-SHA256` (100,000 iterations + 16-byte random salt, verified in constant time). Once unlocked via `POST /api/manage/:adminToken/unlock`, the server issues an `HttpOnly; SameSite=Strict` HMAC-signed session cookie scoped to that draw (and also sets it immediately upon draw creation for the creator's browser).
- **`inviteToken`:** 18 random bytes (`crypto.getRandomValues`), base64url-encoded (24 chars). Unlocks `/p/:inviteToken`. Invalidated and regenerated whenever **Reset & Re-draw** is triggered.

### HTTP Security Headers & Link Hygiene
- **No Referrer Leakage:** Set `Referrer-Policy: no-referrer` globally via Hono middleware, and render all external wish list links with `target="_blank" rel="noopener noreferrer"` so `/p/:token` URLs are never sent to external store websites.
- **No Indexing or Caching:** Set `X-Robots-Tag: noindex, nofollow` and `Cache-Control: no-store` on `/api/*`, `/manage/*`, and `/p/*` responses so capability URLs are never indexed by search engines or stored by shared proxies.
- **Baseline Hardening:** Set `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and strict CORS (same-origin by default).

### Organizer Secrecy & High-Friction Overrides
- `GET /api/manage/:adminToken` **never** returns `assignedToId` or recipient names. It only returns participant contact info, `inviteToken`, `viewedAt`, and `wishlistUpdatedAt` (plus `emergencyRevealedAt`).
- **Emergency Reveal All Matches:**
  - UI displays a warning explaining this breaks Secret Santa secrecy and records a permanent audit badge.
  - User must type the exact confirmation phrase (`REVEAL ALL MATCHES`) to enable the button.
  - Server verifies `{ confirmationPhrase: "REVEAL ALL MATCHES" }`, sets `draws.emergencyRevealedAt = now` (if not already set), and returns the `(giverName -> recipientName)` pairs.
- **Reset & Re-draw:**
  - Available after `status === 'drawn'`.
  - Requires typing `RESET DRAW` in a confirmation modal.
  - Sets `draws.status = 'draft'`, clears `assignedToId`, `viewedAt`, `drawnAt`, `emergencyRevealedAt`, deletes `push_subscriptions` for that draw, and generates brand-new `inviteToken`s for all participants so old links stop working.

### Expiration (90-Day Cleanup)
- `expiresAt` defaults to `90 days` after `eventDate` (end of day UTC), or `90 days` after `createdAt` if `eventDate` is omitted. Updating `eventDate` while in `draft` recalculates `expiresAt`.
- **Lazy enforcement:** Any request to an expired draw returns `410 Gone` with a clear expired state UI.
- **Background purge:** `DELETE FROM draws WHERE expires_at < ?` (cascades to participants, wish lists, and push subscriptions):
  - Cloudflare Workers: daily Cron Trigger (`0 3 * * *`).
  - Docker Node: runs on startup and every 24 hours.

---

## 6. Core Algorithms & Validation

### Derangement Matching (`domain/derangement.ts`)
- Minimum participants required to run a draw: **3** (`participants.length >= 3`).
- Uses unbiased **Fisher-Yates rejection sampling** over participant IDs until `perm[i] !== ids[i]` for every index `i` (expected ~2.72 iterations, $O(N)$).
- Accepts an optional RNG function so Vitest can verify uniform behavior and no-self-match invariants deterministically across sizes $N = 3 \dots 100$.
- Updates all `participants.assignedToId` atomically inside a batch/transaction when transitioning `draws.status` from `'draft'` to `'drawn'`.

### Input & URL Sanitization
- Zod schemas validate all inputs (`name` 1–80 chars, `budget` max 40 chars, `notes` max 1000 chars, up to 30 wish list items per participant, max 100 participants per draw).
- Wish list `url` values are validated to allow only `http:` and `https:` protocols (blocking `javascript:` / `data:` XSS vectors).
- Phone numbers are stripped to digits + optional leading `+` when building `wa.me` / `sms:` links, falling back cleanly if formatted loosely.

---

## 7. API Specification (Hono Routes)

All endpoints live under `/api` and export `AppType` for typed Hono RPC calls from `apps/web`.

### Public / Setup
- `GET /api/health` — Returns `{ ok: true, runtime: "worker" | "node", capabilities: { email: boolean, webPush: boolean } }`.
- `GET /api/push/vapid-public-key` — Returns `{ publicKey: string | null }`.
- `POST /api/draws` — Creates a draw in `draft` state. Returns `{ drawId, adminToken, expiresAt }`.

### Organizer Management (`/api/manage/:adminToken`)
- `GET /api/manage/:adminToken` — If the draw has a passcode and the request lacks a valid unlock cookie, returns `{ locked: true, drawName }` (`200`). Otherwise returns full draw metadata, participant list (without matches), and capability flags.
- `POST /api/manage/:adminToken/unlock` — Verifies `{ passcode }` against `adminPasscodeHash` and sets an `HttpOnly; SameSite=Strict` signed cookie scoped to the draw (returns `401` on invalid passcode). All other `/api/manage/:adminToken/*` write endpoints require this cookie whenever `adminPasscodeHash` is set.
- `PATCH /api/manage/:adminToken` — Updates `name`, `budget`, `eventDate`, `notes` (allowed in `draft`; non-roster metadata like `notes`/`budget` can optionally remain editable or lock—keep `eventDate` & notes editable in `draft`, and allow `notes` edits anytime).
- `POST /api/manage/:adminToken/participants` — Adds a participant (`draft` only).
- `PATCH /api/manage/:adminToken/participants/:participantId` — Edits name/phone/email (`draft` only, or email/phone update while drawn if correcting a typo!).
- `DELETE /api/manage/:adminToken/participants/:participantId` — Removes a participant (`draft` only).
- `POST /api/manage/:adminToken/draw` — Validates `status === 'draft'` and `count >= 3`, runs derangement, persists assignments, sets `status = 'drawn'`.
- `POST /api/manage/:adminToken/send-emails` — Optional bulk/single email send of magic links if `EmailProvider` is configured and participant has an email.
- `POST /api/manage/:adminToken/emergency-reveal` — Requires `{ confirmationPhrase: "REVEAL ALL MATCHES" }`. Marks `emergencyRevealedAt` and returns match pairs.
- `POST /api/manage/:adminToken/reset` — Requires `{ confirmationPhrase: "RESET DRAW" }`. Resets draw to `draft` and rotates all `inviteToken`s.

### Participant Experience (`/api/p/:token`)
- `GET /api/p/:token` — Returns:
  - Draw summary (`name`, `budget`, `eventDate`, `notes`, `status`)
  - Self profile (`id`, `name`, `viewedAt`, `myWishlistItems`)
  - Match info (`match: { name, wishlistUpdatedAt, items } | null` — only populated when `status === 'drawn'`, and `match.name` is masked or revealed depending on `viewedAt`, or returned so the scratch card reveals it and immediately calls `POST /reveal`; to prevent peeking in DevTools before unwrapping, `GET` can return `hasRevealed: boolean` and only include `match.name` once `viewedAt` is set, while `POST /api/p/:token/reveal` sets `viewedAt` and returns the match!).
  - Push subscription status (`isPushSubscribed`).
- `POST /api/p/:token/reveal` — Marks `viewedAt = now` (idempotent) and returns `{ match: { name, wishlistUpdatedAt, items } }`.
- `PUT /api/p/:token/wishlist` — Replaces/saves the participant's wish list items (`items: WishlistItemInput[]`, plus optional `notifySanta: boolean`).
  - Persists items and updates `wishlistUpdatedAt = now`.
  - If `status === 'drawn'` and `notifySanta` is true (and cooldown of 5 minutes since `lastNotifiedGiverAt` has elapsed, or forced via explicit notify), dispatches anonymous notification to the participant's Secret Santa (`giver` where `giver.assignedToId === self.id`).
- `POST /api/p/:token/push-subscribe` — Saves Web Push subscription (`endpoint`, `keys.p256dh`, `keys.auth`) for the participant.
- `DELETE /api/p/:token/push-subscribe` — Removes push subscription(s) for the participant.

---

## 8. Messaging & Notification Details

### 1. WhatsApp & SMS Deep Links (`packages/shared/src/share-links.ts`)
- **Message template (never includes match name):**
  > *"Hi {name}! Join our '{drawName}' gift exchange to reveal who you got and add your wish list: {magicUrl}"*
- **WhatsApp URL:**
  - With phone: `https://wa.me/${cleanDigits}?text=${encodedText}`
  - Without phone: `https://wa.me/?text=${encodedText}` (lets organizer pick contact in WhatsApp!)
- **SMS URL:**
  - `sms:${cleanPhone}?&body=${encodedText}` (works across iOS and Android).
- **Copy Invite Link** button and **"Share Admin Link to My WhatsApp"** button on `/manage/:adminToken`.

### 2. Web Push (VAPID via Web Crypto)
- Service Worker (`apps/web/public/sw.js`) listens for `push` and `notificationclick` events, opening `/p/<giverToken>` when tapped.
- `apps/api/src/notifications/web-push.ts` implements VAPID JWT signing (`ES256` via `crypto.subtle`) and payload encryption (`ECDH` + `HKDF` + `AES-128-GCM` per RFC 8291), using standard `fetch` to post to the browser's push endpoint.
- Works identically on Cloudflare Workers (`workerd`) and Node.js 20+.

### 3. Optional Email Adapter
- **Cloudflare Workers:** Uses `RESEND_API_KEY` + `EMAIL_FROM` via `fetch('https://api.resend.com/emails')`.
- **Docker:** Supports `RESEND_API_KEY` **or** standard `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `EMAIL_FROM`.
- **When unconfigured:** `/api/health` reports `capabilities.email = false`; UI gracefully hides the "Send Email" button and relies on WhatsApp/SMS + Web Push.

---

## 9. Frontend UX & Pages

### `/` — Home & Create Draw
- Clean hero explaining the 3-step zero-account flow (*Create → Share via WhatsApp → Reveal & Wish Lists*).
- **Create Draw Form:** Draw Name (required), Budget (optional), Exchange Date (optional), Group Notes (optional), and **Organizer Passcode** (optional extra lock for the admin page).
- **Manage an Existing Draw:** Compact input where an organizer can paste their unique **Admin Code** (or full `/manage/...` URL) to jump straight back to their dashboard.
- Submitting navigates directly to `/manage/:adminToken` (already unlocked in the creator's browser if a passcode was set).

### `/manage/:adminToken` — Organizer Dashboard
- **Passcode Gate (if enabled):** Prompts for the organizer passcode when opened on a new device/session.
- **Save Admin Link & Code Banner:** Prominent warning to bookmark/copy the URL or Admin Code, with 1-click **Copy Link**, **Copy Code**, and **Send to Myself on WhatsApp**.
- **Draft Mode:**
  - Add participants (Name + Phone and/or Email).
  - Edit Draw Details.
  - **"Run the Draw"** button (shows helper text until 3+ participants are added).
- **Drawn Mode:**
  - Summary banner (Draw Date, Budget, Participant count).
  - **Share & Status List:** Each row shows Name, status badges (`Opened` / `Pending`, `Wishlist Ready`), and action buttons: **WhatsApp**, **SMS**, **Copy Link**, and (if configured + email present) **Email**.
  - **Danger Zone (collapsible):**
    - **Emergency Reveal All Matches** (phrase-typed confirmation modal + persistent audit timestamp banner once used).
    - **Reset & Re-draw** (phrase-typed confirmation modal).

### `/p/:token` — Participant Magic Page
- **Header:** Draw Name, Budget, Exchange Date, Group Notes.
- **Match Reveal Card (`UnwrapCard.tsx`):**
  - Before first reveal: interactive **Gift Box / Scratch Card** tap-to-unwrap animation (calls `POST /api/p/:token/reveal`).
  - After reveal: shows **"You are buying a gift for: {Match Name}"** (plus a small *"Hide name"* privacy toggle in case someone looks over their shoulder!).
- **Match's Wish List Section:**
  - Displays the recipient's items (clickable links, price hints, notes) or an empty state (*"{Name} hasn't added a wish list yet"*).
  - **Push Notification Toggle:** *"Notify me when {Name} updates their wish list"* (registers Service Worker + subscribes via `PushManager`, or shows instructions if browser blocks push).
- **My Wish List Section (`WishlistEditor.tsx`):**
  - Simple form to add/edit/reorder/delete items (`title`, `url`, `priceHint`, `notes`).
  - **"Save Wish List & Notify My Secret Santa"** button with clear feedback (*"Saved! Your Secret Santa was notified via Push/Email"* or *"Saved! (Your Secret Santa hasn't enabled notifications yet)"*).

---

## 10. Dual-Deployment Setup

### Cloudflare Workers (`wrangler.toml`)
- `main = "apps/api/src/entry.worker.ts"`
- `[assets]`: serves built `apps/web/dist` with `not_found_handling = "single-page-application"` and `run_worker_first = ["/api/*"]`.
- `[[d1_databases]]`: binds `DB` to Cloudflare D1.
- `[triggers]`: `crons = ["0 3 * * *"]` for daily 90-day draw cleanup.
- Secrets via `wrangler secret put`: `SESSION_SECRET`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, optional `RESEND_API_KEY`, `EMAIL_FROM`.

### Docker Self-Hosting (`Dockerfile` + `docker-compose.yml`)
- **Multi-stage build:**
  1. `deps` + `build`: installs workspace deps, builds `packages/shared`, builds `apps/web` (Vite), compiles `apps/api` (`tsup` / `tsc`).
  2. `runner`: minimal Node 22 Alpine/Slim image running as non-root user, mounting `/data` volume for `/data/app.db`.
- **Zero-config startup:**
  - Automatically runs Drizzle SQL migrations against `/data/app.db` on boot.
  - Auto-generates & stores `SESSION_SECRET` and VAPID keys in `app_settings` if not supplied via env vars.
- **Environment variables:** `PORT=3000`, `APP_URL`, `DATABASE_PATH=/data/app.db`, optional `SESSION_SECRET`, optional `SMTP_*` or `RESEND_API_KEY`, optional `VAPID_*`.

---

## 11. Implementation Phases & Verification

### Phase 1: Workspace, Schema & Core Domain
- Initialize `pnpm` monorepo (`packages/shared`, `apps/api`, `apps/web`).
- Implement Drizzle schema (`schema.ts`) and generate initial SQL migrations.
- Implement `derangement.ts` and `tokens.ts` + Vitest unit tests (no self-draws, uniform distribution, token entropy/hashing).

### Phase 2: Backend API & Notification Adapters
- Build Hono app (`app.ts`) with Zod validation and all `/api/*` routes.
- Implement D1 (`d1.ts`) and SQLite (`sqlite.ts`) adapters.
- Implement WebCrypto VAPID Web Push (`web-push.ts`), Resend/SMTP adapters, and 90-day cleanup job.
- Write Vitest API integration tests against in-memory/temp SQLite (full draw lifecycle, secrecy guarantees, emergency reveal audit, reset token rotation, wish list notification trigger).

### Phase 3: Frontend PWA (React + Vite + Tailwind + shadcn/ui)
- Set up Vite, Tailwind, shadcn/ui components, and typed Hono RPC client.
- Build `HomePage`, `ManagePage` (including WhatsApp/SMS share actions & high-friction modals), and `ParticipantPage` (Unwrap/Scratch reveal card, Wish List builder, Service Worker + Web Push opt-in).

### Phase 4: Dual Packaging & End-to-End Verification
- Create `wrangler.toml` and verify locally with `wrangler dev` + local D1 migrations.
- Create multi-stage `Dockerfile` + `docker-compose.yml` and verify container build, `/data/app.db` persistence across restarts, and full draw + wishlist flow.
- Write `README.md` covering both *"Deploy Free to Cloudflare Workers"* and *"Self-Host with Docker"*.
