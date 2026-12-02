# syntax=docker/dockerfile:1

FROM node:22-slim AS builder
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

RUN npm ci

COPY packages/ packages/
COPY apps/ apps/

RUN npm run build

FROM node:22-slim AS prod-deps
WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

RUN npm ci --omit=dev --workspace=@onlinedraw/api

FROM node:22-slim AS runner
WORKDIR /app

RUN groupadd --system --gid 1001 giftloop \
  && useradd --system --uid 1001 --gid giftloop giftloop \
  && mkdir -p /data \
  && chown -R giftloop:giftloop /data /app

COPY --from=prod-deps --chown=giftloop:giftloop /app/node_modules ./node_modules
COPY --from=builder --chown=giftloop:giftloop /app/apps/api/dist/entry.node.mjs ./dist/entry.node.mjs
COPY --from=builder --chown=giftloop:giftloop /app/apps/api/drizzle ./drizzle
COPY --from=builder --chown=giftloop:giftloop /app/apps/web/dist ./public

ENV NODE_ENV=production
ENV PORT=3000
ENV DATABASE_PATH=file:/data/app.db
ENV STATIC_DIR=/app/public
ENV MIGRATIONS_DIR=/app/drizzle

USER giftloop
EXPOSE 3000
VOLUME ["/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "/app/dist/entry.node.mjs"]
