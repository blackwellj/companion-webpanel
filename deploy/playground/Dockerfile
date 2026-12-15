FROM node:24-bookworm-slim@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8 AS build
WORKDIR /app
ENV ELECTRON_SKIP_BINARY_DOWNLOAD=1
COPY package.json package-lock.json ./
COPY packages ./packages
RUN npm ci
ARG REVISION
RUN sed -i "s@</title>@ · ${REVISION}</title>@" packages/frontend/index.html \
 && npm run build \
 && printf '%s\n' "$REVISION" > packages/frontend/dist/deployed-commit.txt \
 && npm prune --omit=dev
COPY deploy/playground/probe.cjs ./probe.cjs

FROM node:24-bookworm-slim@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages ./packages
COPY --from=build /app/probe.cjs ./probe.cjs
ENV NODE_ENV=production SERVE_FRONTEND=1 CLIENT_WS_PORT=8080 SIDEKICK_BIND_ADDRESS=0.0.0.0 SIDEKICK_ADVERTISE_LAN=0 SETTINGS_PATH=/data/settings.json
USER node
CMD ["node", "packages/backend/dist/standalone.js"]
