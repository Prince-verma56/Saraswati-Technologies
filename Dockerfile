# syntax=docker/dockerfile:1.7
# Saraswati Technologies: Next.js 16 standalone server, on the Angaar Labs server.
#
#   target "runner"  the website (what runs)
#   target "tools"   migrations, seed and admin scripts (npm run db:migrate / db:seed / admin:*)
#
# Database: Postgres on the same server (DATABASE_URL). Media: local disk (MEDIA_LOCAL_DIR, a mounted volume).

FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Everything the scripts need (tsx, drizzle, the migrations, public/ for the seed). Never served to visitors.
FROM deps AS tools
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
CMD ["sh", "-c", "npm run -s db:migrate && npm run -s db:seed"]

FROM deps AS builder
COPY . .
ENV DOCKER_BUILD=1 NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
# Pages are pre-rendered from the database, so the build reads it. Its address and the secrets arrive as a
# BuildKit secret, mounted for this one step: nothing lands in the image.
RUN --mount=type=secret,id=buildenv,target=/run/secrets/buildenv \
    sh -c 'if [ -f /run/secrets/buildenv ]; then set -a; . /run/secrets/buildenv; set +a; fi; npm run build'

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && groupadd -g 1001 nodejs && useradd -u 1001 -g nodejs -m -s /bin/bash nextjs \
 && mkdir -p /app/storage && chown nextjs:nodejs /app/storage
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
USER nextjs
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD curl -fsS http://127.0.0.1:3000/ >/dev/null || exit 1
CMD ["node", "server.js"]
