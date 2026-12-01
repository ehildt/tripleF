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
ENV PNPM_CONFIG_ALLOW_BUILDS='{"@scarf/scarf":true,"esbuild":true,"vue-demi":true}'
ENV PATH="$PNPM_HOME:$PATH"
WORKDIR /app
RUN corepack enable && chown node:node /app
USER node

FROM base AS dependencies
COPY --chown=node:node package.json pnpm-lock.yaml ./
RUN --mount=type=cache,id=pnpm-dashboard,target=/var/cache/pnpm,uid=1000,gid=1000 \
    pnpm install --frozen-lockfile --store-dir /var/cache/pnpm

FROM dependencies AS build
COPY --chown=node:node . .
RUN pnpm run build

FROM dependencies AS dashboard-development
ENV NODE_OPTIONS="--max-old-space-size=1024" \
    NODE_ENV="development"
COPY --chown=node:node . .
EXPOSE 5173
ENTRYPOINT ["pnpm", "dev", "--host", "0.0.0.0", "--port", "5173"]

FROM nginx:alpine AS dashboard-production
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/ /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
