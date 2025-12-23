# Build stage
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./
COPY apps/api/package*.json ./apps/api/

# Install dependencies
RUN npm ci --workspace=@repo-analyzer/api

# Copy source
COPY apps/api ./apps/api

# Generate Prisma client
RUN npm run db:generate --workspace=@repo-analyzer/api

# Build
RUN npm run build --workspace=@repo-analyzer/api

# Production stage
FROM node:20-alpine AS runner

WORKDIR /app

# Install git (needed for repo cloning)
RUN apk add --no-cache git

# Install semgrep
RUN apk add --no-cache python3 py3-pip && \
    pip3 install --break-system-packages semgrep

# Copy built application
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/api/prisma ./apps/api/prisma
COPY --from=builder /app/apps/api/package.json ./apps/api/

# Create temp directory for repo cloning
RUN mkdir -p /app/tmp/repos

ENV NODE_ENV=production
ENV PORT=4000

EXPOSE 4000

WORKDIR /app/apps/api

CMD ["node", "dist/main.js"]
