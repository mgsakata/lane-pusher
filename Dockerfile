# Production image: one Node process serving the built game and the leaderboard
# API (see deploy/compose.yml).

# The full image, because installing better-sqlite3 compiles it and the slim one
# has no Python or compiler.
FROM node:22 AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:22-slim
ENV NODE_ENV=production \
    LEADERBOARD_DB=/data/leaderboard.db
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/server ./server
COPY --from=build /app/dist ./dist

# A new named volume copies this folder's owner, so the server can write to it
# without running as root.
RUN mkdir /data && chown node:node /data
USER node

EXPOSE 8787
CMD ["node", "--import", "tsx", "server/index.ts"]
