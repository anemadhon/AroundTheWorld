# syntax=docker/dockerfile:1

FROM node:20-alpine AS deps
WORKDIR /app

COPY package.json package-lock.json ./
COPY vendor ./vendor
RUN npm ci

FROM node:20-alpine AS builder
WORKDIR /app

# Next.js rewrites() evaluate these origins at build time for standalone output
ARG BACKEND_INTERNAL_URL=http://main-service:8787
ARG AUDIO_SERVICE_URL=http://edtech-audio-service:8788
ARG IDENTITY_SERVICE_URL=http://edtech-identity-service:8786
ENV BACKEND_INTERNAL_URL=${BACKEND_INTERNAL_URL} \
    AUDIO_SERVICE_URL=${AUDIO_SERVICE_URL} \
    IDENTITY_SERVICE_URL=${IDENTITY_SERVICE_URL} \
    NEXT_TELEMETRY_DISABLED=1

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/public/flags ./public/flags
COPY . .

RUN npm run sync-flags && npm run build

FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3005

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3005

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD sh -c 'wget -qO- http://127.0.0.1:${PORT:-3005}/tv >/dev/null 2>&1 || exit 1'

CMD ["node", "server.js"]
