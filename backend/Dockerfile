# -----------------------------------------------------------
# BASE
# -----------------------------------------------------------
FROM node:22-alpine AS base
WORKDIR /app

# -----------------------------------------------------------
# DEPENDENCIES (dev + prod)
# -----------------------------------------------------------
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

# -----------------------------------------------------------
# DEVELOPMENT
# -----------------------------------------------------------
FROM deps AS development
COPY prisma ./prisma
COPY prisma.config.ts ./
COPY src/config/database-url.ts ./src/config/database-url.ts
COPY entrypoint.sh /usr/local/bin/entrypoint.sh
RUN sed -i 's/\r$//' /usr/local/bin/entrypoint.sh && chmod +x /usr/local/bin/entrypoint.sh
RUN DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/placeholder" npx prisma generate
COPY . .
EXPOSE 3000
ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
CMD ["npx", "tsx", "watch", "src/server.ts"]

# -----------------------------------------------------------
# BUILDER
# -----------------------------------------------------------
FROM deps AS builder
COPY . .
RUN rm -f .env .env.local .env.test .env.*.local
RUN DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/placeholder" npx prisma generate
RUN npm run build

# -----------------------------------------------------------
# PRODUCTION
# -----------------------------------------------------------
FROM base AS production
ENV NODE_ENV=production

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder /app/src/config/database-url.ts ./src/config/database-url.ts
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY entrypoint.sh /usr/local/bin/entrypoint.sh
RUN sed -i 's/\r$//' /usr/local/bin/entrypoint.sh && chmod +x /usr/local/bin/entrypoint.sh

EXPOSE 3000
ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
CMD ["node", "dist/server.js"]
