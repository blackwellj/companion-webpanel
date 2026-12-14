FROM node:24-bookworm-slim@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8 AS build
WORKDIR /app
ENV ELECTRON_SKIP_BINARY_DOWNLOAD=1
COPY . .
RUN npm ci && npm run build && npm prune --omit=dev
ARG REVISION
RUN printf '%s\n' "$REVISION" > packages/frontend/dist/deployed-commit.txt \
 && sed -i "s@</title>@ · ${REVISION}</title>@" packages/frontend/dist/index.html

FROM node:24-bookworm-slim@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages ./packages
COPY --from=build /app/deploy/playground/probe.cjs ./probe.cjs
ENV NODE_ENV=production SERVE_FRONTEND=1 CLIENT_WS_PORT=8080 SETTINGS_PATH=/data/settings.json
USER node
CMD ["node", "packages/backend/dist/standalone.js"]
