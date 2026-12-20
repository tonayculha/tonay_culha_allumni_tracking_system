# Multi-stage or optimized lightweight alpine container
FROM node:20-alpine

# Set working directory
WORKDIR /app

# Ensure security: install curl for health check
RUN apk add --no-cache curl

# Install dependencies (utilizing layer caching)
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Copy application source code and public assets
COPY public ./public
COPY src ./src

# Ensure writable logs directory and proper ownership for non-root node user
RUN mkdir -p /app/logs && chown -R node:node /app

# Run as non-privileged user for container security
USER node

# Environment defaults
ENV NODE_ENV=production \
    PORT=3000 \
    HOST=0.0.0.0

# Expose backend port
EXPOSE 3000

# Container healthcheck probing /api/health
HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -fsS http://127.0.0.1:${PORT:-3000}/api/health || exit 1

# Start production server
CMD ["node", "src/server.js"]
