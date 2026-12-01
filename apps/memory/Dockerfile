# syntax=docker/dockerfile:1

ARG NODE_VERSION=24

FROM node:${NODE_VERSION} AS base
ENV CI=true \
    PNPM_ENABLE_PROGRESS_BAR=false \
    PNPM_CONFIG_CONFIRM_MODULES_PURGE=false \
    PNPM_CONFIG_MINIMUM_RELEASE_AGE=0 \
    HUSKY=0 \
    PNPM_HOME="/pnpm" \
    pnpm_config_verify_deps_before_run=false
ENV PNPM_CONFIG_ALLOW_BUILDS='{"@prisma/engines":true,"@scarf/scarf":true,"@swc/core":true,"esbuild":true,"fastify-socket.io":true,"msgpackr-extract":true,"prisma":true}'
ENV PATH="$PNPM_HOME:$PATH"
WORKDIR /app
RUN corepack enable && chown node:node /app
USER node

FROM base AS dependencies
COPY --chown=node:node package.json pnpm-lock.yaml ./
RUN --mount=type=cache,id=pnpm-memory,target=/var/cache/pnpm,uid=1000,gid=1000 \
    pnpm install --frozen-lockfile --store-dir /var/cache/pnpm

FROM dependencies AS build
COPY --chown=node:node tsconfig*.json shims.d.ts nest-cli.json prisma.config.ts .env.example ./
COPY --chown=node:node prisma ./prisma
COPY --chown=node:node src ./src
RUN cp .env.example .env.prisma \
    && pnpm run build:prod \
    && rm .env.prisma

FROM base AS production-dependencies
COPY --chown=node:node package.json pnpm-lock.yaml ./
RUN --mount=type=cache,id=pnpm-memory,target=/var/cache/pnpm,uid=1000,gid=1000 \
    pnpm install --frozen-lockfile --prod --store-dir /var/cache/pnpm

FROM dependencies AS memory-development
ENV NODE_OPTIONS="--max-old-space-size=2048" \
    NODE_ENV="development" \
    PORT="3400"
COPY --chown=node:node . .
EXPOSE 3400
ENTRYPOINT ["pnpm", "run", "start:dev"]

FROM base AS memory-production
ENV NODE_OPTIONS="--max-old-space-size=2048" \
    NODE_ENV="production"
COPY --chown=node:node package.json ./
COPY --chown=node:node --from=production-dependencies /app/node_modules ./node_modules
COPY --chown=node:node --from=build /app/dist ./dist
COPY --chown=node:node --from=build /app/prisma ./prisma
COPY --chown=node:node --from=build /app/src ./src
COPY --chown=node:node --from=build /app/prisma.config.ts ./
COPY --chown=node:node .env.example ./
EXPOSE 3400
ENTRYPOINT ["node", "dist/main"]
