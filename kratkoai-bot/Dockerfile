# syntax=docker/dockerfile:1

# KratkoAI API — Node runtime for Yandex Cloud.
#
# Replaces the Cloudflare Worker: one container serving HTTP, WebSockets, the
# queue consumer and the retention timer.

# ---------------------------------------------------------------- build

FROM node:24-alpine AS build

WORKDIR /app

# Dependency install is its own layer so a source-only change does not
# reinstall node_modules.
COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json worker-configuration.d.ts ./
COPY src ./src

# Typecheck in the image as well as in CI: a build that compiles but does not
# typecheck is not worth shipping.
RUN npx tsc --noEmit
RUN npm run build

# Production dependencies only, for copying into the runtime stage.
RUN npm ci --omit=dev

# -------------------------------------------------------------- runtime

FROM node:24-alpine AS runtime

# dumb-init gives PID 1 correct signal handling, so SIGTERM reaches Node and
# the graceful shutdown in runtime/server.ts actually runs.
RUN apk add --no-cache dumb-init

ENV NODE_ENV=production
WORKDIR /app

# Run unprivileged. The node image already provides this user.
USER node

COPY --chown=node:node --from=build /app/node_modules ./node_modules
COPY --chown=node:node --from=build /app/dist ./dist
COPY --chown=node:node --from=build /app/package.json ./package.json

# Migrations travel with the image so a deployment and its schema cannot
# drift apart.
COPY --chown=node:node migrations-postgres ./migrations-postgres

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "dist/server.mjs"]
