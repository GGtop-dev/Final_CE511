# Backend — Node.js 20 + TypeScript
# Stage 1: build
FROM node:20-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci

COPY tsconfig.json server.ts ./
COPY Phase1/ ./Phase1/
COPY Phase2/ ./Phase2/
COPY Phase3/ ./Phase3/
COPY Phase4/ ./Phase4/

RUN npm run build

# Stage 2: production image (no devDependencies, no source)
FROM node:20-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json* ./
RUN npm ci --omit=dev

COPY --from=builder /app/dist ./dist

EXPOSE 3000
CMD ["node", "dist/server.js"]
