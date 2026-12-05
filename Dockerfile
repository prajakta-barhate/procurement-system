# Production image: one container serves the API and the built web app (ADR-002).

FROM node:24-alpine AS base
# The Prisma CLI (migrations at start-up) needs OpenSSL.
RUN apk add --no-cache openssl
ENV CHECKPOINT_DISABLE=1 PRISMA_HIDE_UPDATE_MESSAGE=1
WORKDIR /app

# Package manifests plus what `prisma generate` (postinstall) needs, so the install layer is cached.
FROM base AS manifests
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/prisma.config.ts apps/api/
COPY apps/api/prisma apps/api/prisma
COPY apps/web/package.json apps/web/
# Git hooks are for development only.
RUN npm pkg delete scripts.prepare

FROM manifests AS build
RUN npm ci
COPY packages packages
COPY apps apps
COPY tsconfig.base.json ./
RUN npm run build

FROM manifests AS prod-deps
RUN npm ci --omit=dev --workspace apps/api --workspace packages/shared \
  && npm cache clean --force

FROM base AS runtime
ENV NODE_ENV=production \
  PORT=3000 \
  WEB_DIST_DIR=/app/apps/web/dist
COPY --from=prod-deps /app/node_modules node_modules
COPY --from=build /app/packages/shared/package.json packages/shared/
COPY --from=build /app/packages/shared/dist packages/shared/dist
COPY --from=build /app/apps/api/package.json /app/apps/api/prisma.config.ts apps/api/
COPY --from=build /app/apps/api/prisma apps/api/prisma
COPY --from=build /app/apps/api/dist apps/api/dist
COPY --from=build /app/apps/web/dist apps/web/dist
COPY docker/entrypoint.sh docker/entrypoint.sh

USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://localhost:' + process.env.PORT + '/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["sh", "/app/docker/entrypoint.sh"]
